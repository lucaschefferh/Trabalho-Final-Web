// Dados e dublês simples compartilhados pelos testes unitários (sem banco).
import type { Order, User } from '../../src/models/index.js';

export const user = (patch: Partial<User> = {}): User => ({
  id: 'u1',
  name: 'Cliente Demo',
  email: 'cliente@demo.com',
  phone: '',
  passwordHash: 'hash',
  role: 'CLIENTE',
  emailVerified: true,
  active: true,
  deletedAt: null,
  createdAt: new Date(),
  ...patch,
});

export const order = (patch: Partial<Order> = {}): Order => ({
  id: 'o1',
  number: 1001,
  customerId: 'u1',
  customerName: 'Cliente',
  courierId: null,
  courierName: null,
  fulfillment: 'ENTREGA',
  status: 'PAGO',
  paymentStatus: 'APROVADO',
  subtotalCents: 2800,
  discountCents: 0,
  deliveryFeeCents: 500,
  freeShipping: false,
  totalCents: 3300,
  couponCode: null,
  address: {
    id: 'ad1',
    cep: '85000-000',
    neighborhood: 'Centro',
    street: 'Rua das Flores',
    number: '100',
  },
  expiresAt: null,
  paidAt: null,
  readyAt: null,
  statusChangedAt: new Date(),
  createdAt: new Date(),
  ...patch,
});

// Transação falsa: executa a função com o mesmo "manager".
export const fakeDb = (manager: object, repository: object = {}) =>
  ({
    manager,
    transaction: (work: (m: object) => unknown) => work(manager),
    getRepository: () => repository,
  }) as never;
