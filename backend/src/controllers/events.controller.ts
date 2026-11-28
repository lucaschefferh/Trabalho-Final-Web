import { Controller, Sse } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  AllowQueryToken,
  CurrentUser,
  Roles,
  TokenExpiresAt,
} from '../decorators/auth.decorators.js';
import type { Role } from '../types/contract.js';
import type { User } from '../models/index.js';
import { EventsService } from '../services/events.service.js';

// Um endpoint por perfil. O token vem em ?access_token= (não registrar essa URL em log).
@ApiTags('events')
@AllowQueryToken()
@Controller('events')
export class EventsController {
  constructor(private readonly events: EventsService) {}

  @Sse('me')
  @Roles('CLIENTE')
  me(@CurrentUser() user: User, @TokenExpiresAt() until: Date) {
    return this.events.stream(
      (e) => e.type === 'order.status' && e.customerId === user.id,
      until,
    );
  }

  @Sse('kitchen')
  @Roles('COZINHEIRO')
  kitchen(@TokenExpiresAt() until: Date) {
    return this.forRole('COZINHEIRO', until);
  }

  @Sse('delivery')
  @Roles('ENTREGADOR')
  delivery(@TokenExpiresAt() until: Date) {
    return this.forRole('ENTREGADOR', until);
  }

  @Sse('admin')
  @Roles('ADMIN')
  admin(@TokenExpiresAt() until: Date) {
    return this.forRole('ADMIN', until);
  }

  private forRole(role: Role, until: Date) {
    return this.events.stream((e) => e.roles.includes(role), until);
  }
}
