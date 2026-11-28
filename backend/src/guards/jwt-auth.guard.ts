import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { DataSource } from 'typeorm';
import {
  type AuthRequest,
  IS_PUBLIC,
  QUERY_TOKEN,
} from '../decorators/auth.decorators.js';
import { User } from '../models/index.js';

const unauthenticated = () => new UnauthorizedException('Não autenticado.');

// 1º guard: quem é você? (401)
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly db: DataSource,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets))
      return true;

    const request = context.switchToHttp().getRequest<AuthRequest>();
    const [scheme, header] = request.headers.authorization?.split(' ') ?? [];
    let token = scheme === 'Bearer' ? header : undefined;
    if (
      !token &&
      this.reflector.getAllAndOverride<boolean>(QUERY_TOKEN, targets)
    ) {
      const query = request.query.access_token;
      token = typeof query === 'string' ? query : undefined;
    }
    if (!token) throw unauthenticated();

    let payload: { sub: string; exp: number };
    try {
      payload = await this.jwt.verifyAsync(token);
    } catch {
      throw unauthenticated();
    }
    // O papel e a situação vêm do banco: desativar ou excluir a conta vale na hora.
    const user = await this.db
      .getRepository(User)
      .findOneBy({ id: payload.sub });
    if (!user || !user.active || user.deletedAt) throw unauthenticated();

    request.user = user;
    request.tokenExpiresAt = new Date(payload.exp * 1000);
    return true;
  }
}
