import {
  createParamDecorator,
  type ExecutionContext,
  SetMetadata,
} from '@nestjs/common';
import type { Request } from 'express';
import { type Role, ROLES } from '../types/contract.js';
import type { User } from '../models/index.js';

// RBAC (PRD RF1). A regra é "negado por padrão": toda rota precisa declarar @Public(), @Roles(...) ou @AnyRole().
export const IS_PUBLIC = 'auth:public';
export const ROLES_KEY = 'auth:roles';
export const QUERY_TOKEN = 'auth:query-token';

export const Public = () => SetMetadata(IS_PUBLIC, true);
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
export const AnyRole = () => Roles(...ROLES);
// Só para SSE: o EventSource não envia o header Authorization.
export const AllowQueryToken = () => SetMetadata(QUERY_TOKEN, true);

export type AuthRequest = Request & { user?: User; tokenExpiresAt?: Date };

export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext) =>
    ctx.switchToHttp().getRequest<AuthRequest>().user,
);
export const TokenExpiresAt = createParamDecorator(
  (_: unknown, ctx: ExecutionContext) =>
    ctx.switchToHttp().getRequest<AuthRequest>().tokenExpiresAt,
);
