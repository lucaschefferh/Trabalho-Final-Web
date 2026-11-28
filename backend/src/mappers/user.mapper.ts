import type { Role } from '../types/contract.js';
import type { Address, AddressView, User } from '../models/index.js';

export interface UserView {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: Role;
}

// Nunca devolver a entidade: ela carrega o hash da senha.
export const toUserView = (u: User): UserView => ({
  id: u.id,
  name: u.name,
  email: u.email,
  phone: u.phone || undefined,
  role: u.role,
});

export const toAddressView = (a: Address): AddressView => ({
  id: a.id,
  cep: a.cep,
  neighborhood: a.neighborhood,
  street: a.street,
  number: a.number,
  complement: a.complement ?? undefined,
});
