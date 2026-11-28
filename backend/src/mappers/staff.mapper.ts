import type { User } from '../models/index.js';

export const toStaffView = (u: User) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  active: u.active,
});
