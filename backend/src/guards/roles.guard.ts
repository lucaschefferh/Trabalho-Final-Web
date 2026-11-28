import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  type AuthRequest,
  IS_PUBLIC,
  ROLES_KEY,
} from '../decorators/auth.decorators.js';
import type { Role } from '../types/contract.js';

// 2º guard: o seu papel pode? (403)
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets))
      return true;

    const roles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, targets);
    const { user } = context.switchToHttp().getRequest<AuthRequest>();
    // Rota sem papel declarado é rota fechada.
    if (!user || !roles?.includes(user.role))
      throw new ForbiddenException('Sem permissão.');
    return true;
  }
}
