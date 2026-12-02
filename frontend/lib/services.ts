import { http, renewSession } from './api'
import type {
  ReviewInput, AdminMenu, AdminOrder, Coupon, CouponInput, DeliverySettings, MenuItem, MenuItemInput, NewStaff, OpeningHour, Report, StaffUser, Category, OrderStatus,
  Address, DeliveryOrder, KitchenHistoryOrder, KitchenOrder, LoginResponse, MenuResponse, Neighborhood, NewAddress, Order, PayInput,
  Quote, QuoteInput, RegisterInput, StoreStatus, User,
} from './types'

// Camada de serviço: um objeto por recurso, nenhum componente chama o Axios direto.
const get = <T,>(url: string) => http.get<T>(url).then((r) => r.data)
const post = <T,>(url: string, body?: unknown) => http.post<T>(url, body).then((r) => r.data)

export const authService = {
  register: (i: RegisterInput) => post<{ message: string; confirmCode?: string }>('/auth/register', i),
  confirmEmail: (email: string, code: string) => post<{ message: string }>('/auth/confirm-email', { email, code }),
  resendConfirmation: (email: string) => post<{ message: string }>('/auth/resend-confirmation', { email }),
  login: (email: string, password: string) => post<LoginResponse>('/auth/login', { email, password }),
  refresh: () => renewSession(),
  logout: () => post<void>('/auth/logout'),
  forgotPassword: (email: string) => post<{ message: string }>('/auth/forgot-password', { email }),
  resetPassword: (token: string, password: string) => post<{ message: string }>('/auth/reset-password', { token, password }),
  deleteAccount: () => http.delete('/me').then(() => undefined),
}

export const meService = {
  get: () => get<User>('/me'),
  addresses: () => get<Address[]>('/me/addresses'),
  addAddress: (a: NewAddress) => post<Address>('/me/addresses', a),
  updateProfile: (p: { name?: string; phone?: string }) => http.patch<User>('/me', p).then((r) => r.data),
  changePassword: (currentPassword: string, newPassword: string) => http.put('/me/password', { currentPassword, newPassword }).then(() => undefined),
  updateAddress: (id: string, a: NewAddress) => http.put<Address>(`/me/addresses/${id}`, a).then((r) => r.data),
  removeAddress: (id: string) => http.delete(`/me/addresses/${id}`).then(() => undefined),
}

export const storeService = {
  menu: () => get<MenuResponse>('/menu'),
  status: () => get<StoreStatus>('/store/status'),
  neighborhoods: () => get<Neighborhood[]>('/delivery/neighborhoods'),
}

export const ordersService = {
  quote: (i: QuoteInput) => post<Quote>('/orders/quote', i),
  create: (i: QuoteInput) => post<Order>('/orders', i),
  pay: (id: string, i: PayInput) => post<Order>(`/orders/${id}/pay`, i),
  cancel: (id: string) => post<Order>(`/orders/${id}/cancel`),
  list: () => get<Order[]>('/orders'),
  get: (id: string) => get<Order>(`/orders/${id}`),
  review: (id: string, i: ReviewInput) => post<Order>(`/orders/${id}/reviews`, i),
}

export const kitchenService = {
  list: () => get<KitchenOrder[]>('/kitchen/orders'),
  history: () => get<KitchenHistoryOrder[]>('/kitchen/orders/history'),
  start: (id: string) => post<KitchenOrder>(`/kitchen/orders/${id}/start`),
  ready: (id: string) => post<KitchenOrder>(`/kitchen/orders/${id}/ready`),
  handover: (id: string) => post<KitchenOrder>(`/kitchen/orders/${id}/handover`), // retirada: entrega o pedido pronto ao cliente
  cancel: (id: string) => post<KitchenOrder>(`/kitchen/orders/${id}/cancel`),
}

export const deliveryService = {
  queue: () => get<DeliveryOrder[]>('/deliveries/queue'),
  mine: () => get<DeliveryOrder[]>('/deliveries/mine'),
  accept: (id: string) => post<DeliveryOrder>(`/deliveries/${id}/accept`),
  deliver: (id: string) => post<DeliveryOrder>(`/deliveries/${id}/deliver`),
}

const put = <T,>(url: string, body?: unknown) => http.put<T>(url, body).then((r) => r.data)
const del = (url: string) => http.delete(url).then(() => undefined)

export const adminService = {
  report: (from: string, to: string) => get<Report>(`/admin/reports?from=${from}&to=${to}`),
  orders: (status?: OrderStatus) => get<AdminOrder[]>(`/admin/orders${status ? `?status=${status}` : ''}`),
  cancelOrder: (id: string) => post<AdminOrder>(`/admin/orders/${id}/cancel`),

  menu: () => get<AdminMenu>('/admin/menu'),
  createItem: (i: MenuItemInput) => post<MenuItem>('/admin/items', i),
  updateItem: (id: string, i: MenuItemInput) => put<MenuItem>(`/admin/items/${id}`, i),
  createCategory: (name: string) => post<Category>('/admin/categories', { name }),
  renameCategory: (id: string, name: string) => put<Category>(`/admin/categories/${id}`, { name }),
  deleteCategory: (id: string) => del(`/admin/categories/${id}`),

  coupons: () => get<Coupon[]>('/admin/coupons'),
  createCoupon: (c: CouponInput) => post<Coupon>('/admin/coupons', c),
  updateCoupon: (id: string, c: CouponInput) => put<Coupon>(`/admin/coupons/${id}`, c),
  deleteCoupon: (id: string) => del(`/admin/coupons/${id}`),

  delivery: () => get<DeliverySettings>('/admin/delivery'),
  saveDelivery: (d: DeliverySettings) => put<DeliverySettings>('/admin/delivery', d),
  hours: () => get<OpeningHour[]>('/admin/hours'),
  saveHours: (h: OpeningHour[]) => put<OpeningHour[]>('/admin/hours', h),

  staff: () => get<StaffUser[]>('/admin/staff'),
  createStaff: (u: NewStaff) => post<StaffUser>('/admin/staff', u),
  setStaffActive: (id: string, active: boolean) => put<StaffUser>(`/admin/staff/${id}/active`, { active }),
}
