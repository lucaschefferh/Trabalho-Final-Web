import {
  Injectable,
  type MessageEvent,
  type OnModuleDestroy,
} from '@nestjs/common';
import {
  filter,
  interval,
  map,
  merge,
  type Observable,
  startWith,
  Subject,
  takeUntil,
  timer,
} from 'rxjs';
import type { Role } from '../types/contract.js';

export interface DomainEvent {
  type: 'order.status' | 'order.new' | 'order.ready';
  data: Record<string, unknown>;
  customerId?: string; // dono do pedido (canal /events/me)
  roles: Role[]; // canais da equipe
}

// Mantém a conexão viva: o proxy do Next encerra conexões ociosas após 30 s.
const HEARTBEAT_MS = 15_000;

// Tempo real em memória (uma instância só, como na demonstração).
@Injectable()
export class EventsService implements OnModuleDestroy {
  private readonly events = new Subject<DomainEvent>();
  private readonly shutdown = new Subject<void>();

  // Chamado SOMENTE depois do commit da transação.
  publish(event: DomainEvent) {
    this.events.next(event);
  }

  stream(
    matches: (e: DomainEvent) => boolean,
    until: Date,
  ): Observable<MessageEvent> {
    const ping = interval(HEARTBEAT_MS).pipe(
      startWith(0),
      map((): MessageEvent => ({ type: 'ping', data: '' })),
    );
    return merge(
      this.events.pipe(
        filter(matches),
        map((e): MessageEvent => ({ type: e.type, data: e.data })),
      ),
      ping,
    ).pipe(
      takeUntil(timer(until)), // o stream não sobrevive ao access token que o abriu
      takeUntil(this.shutdown),
    );
  }

  onModuleDestroy() {
    this.shutdown.next();
  }
}
