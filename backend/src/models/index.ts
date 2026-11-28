import { User } from './user.model.js';
import { Address } from './address.model.js';
import {
  RefreshToken,
  EmailVerificationToken,
  PasswordResetToken,
} from './token.model.js';
import { EmailOutbox } from './email-outbox.model.js';
import { Category } from './category.model.js';
import { MenuItem } from './menu-item.model.js';
import { DeliveryZone, DeliveryFeeBand } from './delivery.model.js';
import { StoreSettings, OpeningHour } from './store.model.js';
import { Coupon, CouponUsage } from './coupon.model.js';
import { Order } from './order.model.js';
import { OrderLine } from './order-line.model.js';
import { OrderStatusHistory } from './order-status-history.model.js';
import { Payment } from './payment.model.js';
import { Review } from './review.model.js';

// Modelos (entidades do TypeORM): só chaves estrangeiras, sem relações do ORM,
// o que evita ciclos de import no ESM e deixa cada consulta explícita.
export const ENTITIES = [
  User,
  Address,
  RefreshToken,
  EmailVerificationToken,
  PasswordResetToken,
  EmailOutbox,
  Category,
  MenuItem,
  DeliveryZone,
  DeliveryFeeBand,
  StoreSettings,
  OpeningHour,
  Coupon,
  Order,
  OrderLine,
  OrderStatusHistory,
  Payment,
  CouponUsage,
  Review,
];

export {
  User,
  Address,
  RefreshToken,
  EmailVerificationToken,
  PasswordResetToken,
  EmailOutbox,
  Category,
  MenuItem,
  DeliveryZone,
  DeliveryFeeBand,
  StoreSettings,
  OpeningHour,
  Coupon,
  CouponUsage,
  Order,
  OrderLine,
  OrderStatusHistory,
  Payment,
  Review,
};
export type { EmailState } from './email-outbox.model.js';
export type { AddressView } from '../types/contract.js';
