import type { Category, Coupon, DeliveryZone, FeeBand, MenuItem, OpeningHour, PickupInfo } from '@/lib/types'

export const categories: Category[] = [
  { id: 'c1', name: 'Hambúrgueres' },
  { id: 'c2', name: 'Acompanhamentos' },
  { id: 'c3', name: 'Bebidas' },
  { id: 'c4', name: 'Sobremesas' },
]

// Fotos do UI Kit, em /public/food. Ids, preços e grupos de opções são usados pelos testes de preço.
const img = (name: string) => `/food/${name}.jpg`

export const menuItems: MenuItem[] = [
  {
    id: 'i1', categoryId: 'c1', name: 'Smash Clássico', description: 'Dois smash patties, cheddar curado, cebola caramelizada e molho da casa no brioche.',
    priceCents: 2800, imageUrl: img('burger-classic'), stock: 20, active: true,
    optionGroups: [{ id: 'g1', name: 'Ponto da carne', min: 1, max: 1, choices: [
      { id: 'o1', name: 'Mal passado', priceCents: 0 }, { id: 'o2', name: 'Ao ponto', priceCents: 0 }, { id: 'o3', name: 'Bem passado', priceCents: 0 },
    ] }],
    addons: [{ id: 'a1', name: 'Bacon', priceCents: 400 }, { id: 'a2', name: 'Ovo', priceCents: 250 }, { id: 'a3', name: 'Cheddar extra', priceCents: 300 }],
    removableIngredients: ['Cebola', 'Picles', 'Molho da casa', 'Alface'],
  },
  {
    id: 'i2', categoryId: 'c1', name: 'Defumado & Bacon', description: 'Blend de carne, bacon defumado em lenha, cebola crispy e barbecue de bourbon.',
    priceCents: 2600, imageUrl: img('burger-bacon'), stock: 15, active: true,
    optionGroups: [], addons: [{ id: 'a1', name: 'Bacon', priceCents: 400 }],
    removableIngredients: ['Cebola crispy', 'Barbecue'],
  },
  {
    id: 'i3', categoryId: 'c1', name: 'Duplo Trufado', description: 'Dois blends de carne maturada, maionese de trufa, queijo curado e brioche artesanal.',
    priceCents: 3200, imageUrl: img('burger-truffle'), stock: 10, active: true,
    optionGroups: [
      { id: 'g2', name: 'Carnes', min: 1, max: 1, choices: [
        { id: 'o4', name: 'Simples', priceCents: 0 }, { id: 'o5', name: 'Duplo', priceCents: 1200 },
      ] },
      { id: 'g3', name: 'Molho extra', min: 0, max: 1, choices: [
        { id: 'o6', name: 'Maionese de alho', priceCents: 600 }, { id: 'o7', name: 'Cheddar cremoso', priceCents: 600 },
      ] },
    ],
    addons: [{ id: 'a4', name: 'Cogumelos grelhados', priceCents: 300 }],
    removableIngredients: ['Rúcula'],
  },
  {
    id: 'i4', categoryId: 'c1', name: 'Kimchi & Costelinha', description: 'Blend de carne, costelinha de porco braseada, kimchi e gochujang.',
    priceCents: 3600, imageUrl: img('burger-kimchi'), stock: 0, active: true,
    optionGroups: [{ id: 'g2', name: 'Carnes', min: 1, max: 1, choices: [
      { id: 'o4', name: 'Simples', priceCents: 0 }, { id: 'o5', name: 'Duplo', priceCents: 1200 },
    ] }],
    addons: [], removableIngredients: ['Kimchi'],
  },
  {
    id: 'i7', categoryId: 'c2', name: 'Batata Rústica', description: 'Batatas cortadas à mão, fritas em sebo bovino e finalizadas com alecrim.',
    priceCents: 1400, imageUrl: img('fries'), stock: 40, active: true,
    optionGroups: [{ id: 'g6', name: 'Molho', min: 1, max: 1, choices: [
      { id: 'o14', name: 'Maionese de ervas', priceCents: 0 }, { id: 'o15', name: 'Cheddar', priceCents: 300 },
    ] }],
    addons: [], removableIngredients: ['Alecrim'],
  },
  {
    id: 'i8', categoryId: 'c2', name: 'Tots de Trufa', description: 'Bolinhas crocantes de batata com parmesão e óleo de trufa.',
    priceCents: 1800, imageUrl: img('tots'), stock: 25, active: true,
    optionGroups: [], addons: [{ id: 'a5', name: 'Molho trufado', priceCents: 400 }], removableIngredients: [],
  },
  {
    id: 'i9', categoryId: 'c2', name: 'Onion Rings', description: 'Anéis de cebola empanados na cerveja, com molho picante.',
    priceCents: 1600, imageUrl: img('rings'), stock: 25, active: true,
    optionGroups: [], addons: [], removableIngredients: [],
  },
  {
    id: 'i5', categoryId: 'c3', name: 'Ginger Beer', description: 'Refrigerante artesanal de gengibre, 350 ml.',
    priceCents: 600, imageUrl: img('ginger-beer'), stock: 100, active: true,
    optionGroups: [{ id: 'g4', name: 'Sabor', min: 1, max: 1, choices: [
      { id: 'o8', name: 'Original', priceCents: 0 }, { id: 'o9', name: 'Limão', priceCents: 0 }, { id: 'o10', name: 'Maracujá', priceCents: 0 },
    ] }],
    addons: [], removableIngredients: [],
  },
  {
    id: 'i6', categoryId: 'c3', name: 'Milk-shake de Chocolate', description: 'Sorvete artesanal batido com chocolate belga, 400 ml.',
    priceCents: 1800, imageUrl: img('shake-chocolate'), stock: 30, active: true,
    optionGroups: [{ id: 'g5', name: 'Cobertura', min: 1, max: 2, choices: [
      { id: 'o11', name: 'Chantilly', priceCents: 0 }, { id: 'o12', name: 'Granulado', priceCents: 0 }, { id: 'o13', name: 'Calda de caramelo', priceCents: 0 },
    ] }],
    addons: [], removableIngredients: [],
  },
  {
    id: 'i10', categoryId: 'c3', name: 'Água Mineral', description: 'Água mineral gelada, 500 ml.',
    priceCents: 400, imageUrl: img('water'), stock: 200, active: true,
    optionGroups: [{ id: 'g7', name: 'Tipo', min: 1, max: 1, choices: [
      { id: 'o16', name: 'Sem gás', priceCents: 0 }, { id: 'o17', name: 'Com gás', priceCents: 0 },
    ] }],
    addons: [], removableIngredients: [],
  },
  {
    id: 'i11', categoryId: 'c3', name: 'Refrigerante', description: 'Refrigerante gelado, lata de 350 ml.',
    priceCents: 600, imageUrl: img('soda'), stock: 120, active: true,
    optionGroups: [{ id: 'g8', name: 'Sabor', min: 1, max: 1, choices: [
      { id: 'o18', name: 'Coca-Cola', priceCents: 0 }, { id: 'o19', name: 'Coca-Cola Zero', priceCents: 0 }, { id: 'o20', name: 'Guaraná', priceCents: 0 }, { id: 'o21', name: 'Limão', priceCents: 0 },
    ] }],
    addons: [], removableIngredients: [],
  },
  {
    id: 'i12', categoryId: 'c3', name: 'Chá Gelado', description: 'Chá preto gelado com rodelas de limão, 400 ml.',
    priceCents: 800, imageUrl: img('iced-tea'), stock: 60, active: true,
    optionGroups: [{ id: 'g9', name: 'Sabor', min: 1, max: 1, choices: [
      { id: 'o22', name: 'Limão', priceCents: 0 }, { id: 'o23', name: 'Pêssego', priceCents: 0 },
    ] }],
    addons: [], removableIngredients: [],
  },
  {
    id: 'i13', categoryId: 'c4', name: 'Sundae de Chocolate', description: 'Sorvete de creme com calda quente de chocolate e raspas, servido na panelinha.',
    priceCents: 1600, imageUrl: img('sundae'), stock: 25, active: true,
    optionGroups: [], addons: [{ id: 'a6', name: 'Calda extra', priceCents: 200 }], removableIngredients: [],
  },
  {
    id: 'i14', categoryId: 'c4', name: 'Cheesecake de Mirtilo', description: 'Fatia de cheesecake cremoso com geleia de mirtilo.',
    priceCents: 1500, imageUrl: img('cheesecake'), stock: 20, active: true,
    optionGroups: [], addons: [], removableIngredients: [],
  },
]

// bairro -> distância (km) até a unidade (PRD §5 RF4)
export const zones: DeliveryZone[] = [
  // Bairros urbanos de Santa Helena (PR); distâncias aproximadas a partir do Centro (ajustáveis em /admin/entrega).
  { id: 'z1', name: 'Centro', km: 1, cepPrefix: '85892' },
  { id: 'z2', name: 'Cidade Alta', km: 1.5, cepPrefix: '85892' },
  { id: 'z3', name: 'Bela Vista', km: 1.8, cepPrefix: '85892' },
  { id: 'z4', name: 'São Luiz', km: 2.5, cepPrefix: '85892' },
  { id: 'z5', name: 'União', km: 3, cepPrefix: '85892' },
  { id: 'z6', name: 'Progresso', km: 3.2, cepPrefix: '85892' },
  { id: 'z7', name: 'Alto Alegre', km: 3.5, cepPrefix: '85892' },
  { id: 'z8', name: 'Vila Rica', km: 4, cepPrefix: '85892' },
  { id: 'z9', name: 'Nascer do Sol', km: 4.5, cepPrefix: '85892' },
  { id: 'z10', name: 'Baixada Amarela', km: 5, cepPrefix: '85892' },
  { id: 'z11', name: 'Parque Industrial Cirillo Caumo', km: 6, cepPrefix: '85892' },
  { id: 'z12', name: 'Balneário', km: 7, cepPrefix: '85892' },
  { id: 'z13', name: 'Distrito de São Clemente', km: 25, cepPrefix: '85892' }, // fora das faixas
]
export const feeBands: FeeBand[] = [
  { upToKm: 2, feeCents: 500 },
  { upToKm: 4, feeCents: 800 },
  { upToKm: 8, feeCents: 1200 },
]

// Aberto todos os dias, o dia inteiro: a demo funciona a qualquer hora. O admin edita em /admin/horarios.
const defaultHours: OpeningHour[] = Array.from({ length: 7 }, (_, day) => ({ day, closed: false, open: '00:00', close: '23:59' }))
// Configurações editáveis pelo admin. Objeto mutável (e não constantes) para a edição valer em todo o mock.
export const store = {
  freeShippingMinCents: 8000, hours: defaultHours,
  // Onde o cliente retira o pedido (o admin edita em /admin/entrega).
  pickup: { cep: '85892-000', neighborhood: 'Centro', street: 'Avenida Brasil', number: '1000', instructions: 'Retire no balcão e informe o número do pedido.' } as PickupInfo,
}

const base = { startsAt: '2020-01-01', maxUsesPerCustomer: 10, active: true, used: 0 }
export const coupons: Coupon[] = [
  { ...base, id: 'cp1', code: 'BEMVINDO10', kind: 'PERCENT', value: 10, capCents: 1500, minOrderCents: 3000, freeShipping: false, expiresAt: '2030-01-01', maxUses: 100 },
  { ...base, id: 'cp2', code: 'FRETEGRATIS', kind: 'FIXED', value: 0, minOrderCents: 4000, freeShipping: true, expiresAt: '2030-01-01', maxUses: 100 },
  { ...base, id: 'cp3', code: 'DESC5', kind: 'FIXED', value: 500, minOrderCents: 2500, freeShipping: false, expiresAt: '2030-01-01', maxUses: 100 },
  { ...base, id: 'cp4', code: 'EXPIRADO', kind: 'FIXED', value: 500, minOrderCents: 0, freeShipping: false, expiresAt: '2020-01-02', maxUses: 100 },
]

export interface MockUser {
  id: string; name: string; email: string; phone: string; password: string
  role: 'CLIENTE' | 'COZINHEIRO' | 'ENTREGADOR' | 'ADMIN'; verified: boolean; active?: boolean
}
export const seedUsers: MockUser[] = [
  { id: 'u1', name: 'Cliente Demo', email: 'cliente@demo.com', phone: '(45) 90000-0001', password: '123456', role: 'CLIENTE', verified: true },
  { id: 'u2', name: 'Cozinheiro Demo', email: 'cozinha@demo.com', phone: '(45) 90000-0002', password: '123456', role: 'COZINHEIRO', verified: true },
  { id: 'u3', name: 'Entregador Demo', email: 'entregador@demo.com', phone: '(45) 90000-0003', password: '123456', role: 'ENTREGADOR', verified: true },
  { id: 'u5', name: 'Entregador Dois', email: 'entregador2@demo.com', phone: '(45) 90000-0005', password: '123456', role: 'ENTREGADOR', verified: true },
  { id: 'u4', name: 'Admin Demo', email: 'admin@demo.com', phone: '(45) 90000-0004', password: '123456', role: 'ADMIN', verified: true },
]
