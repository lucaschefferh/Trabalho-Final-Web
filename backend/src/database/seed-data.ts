import type { MenuItemView, OpeningHourView } from '../types/contract.js';
import type { CouponRule } from '../rules/pricing.rules.js';

// Dados de demonstração (PRD §10.1), os mesmos do mock do front (frontend/mocks/seed.ts).
// Ids, preços e grupos de opções são usados pelos testes de preço.

export const categories = [
  { id: 'c1', name: 'Hambúrgueres' },
  { id: 'c2', name: 'Acompanhamentos' },
  { id: 'c3', name: 'Bebidas' },
  { id: 'c4', name: 'Sobremesas' },
];

const img = (name: string) => `/food/${name}.jpg`; // fotos servidas pelo front
const choice = (id: string, name: string, priceCents = 0) => ({
  id,
  name,
  priceCents,
});
const meat = {
  id: 'g2',
  name: 'Carnes',
  min: 1,
  max: 1,
  choices: [choice('o4', 'Simples'), choice('o5', 'Duplo', 1200)],
};

export const menuItems: MenuItemView[] = [
  {
    id: 'i1',
    categoryId: 'c1',
    name: 'Smash Clássico',
    description:
      'Dois smash patties, cheddar curado, cebola caramelizada e molho da casa no brioche.',
    priceCents: 2800,
    imageUrl: img('burger-classic'),
    stock: 20,
    active: true,
    optionGroups: [
      {
        id: 'g1',
        name: 'Ponto da carne',
        min: 1,
        max: 1,
        choices: [
          choice('o1', 'Mal passado'),
          choice('o2', 'Ao ponto'),
          choice('o3', 'Bem passado'),
        ],
      },
    ],
    addons: [
      choice('a1', 'Bacon', 400),
      choice('a2', 'Ovo', 250),
      choice('a3', 'Cheddar extra', 300),
    ],
    removableIngredients: ['Cebola', 'Picles', 'Molho da casa', 'Alface'],
  },
  {
    id: 'i2',
    categoryId: 'c1',
    name: 'Defumado & Bacon',
    description:
      'Blend de carne, bacon defumado em lenha, cebola crispy e barbecue de bourbon.',
    priceCents: 2600,
    imageUrl: img('burger-bacon'),
    stock: 15,
    active: true,
    optionGroups: [],
    addons: [choice('a1', 'Bacon', 400)],
    removableIngredients: ['Cebola crispy', 'Barbecue'],
  },
  {
    id: 'i3',
    categoryId: 'c1',
    name: 'Duplo Trufado',
    description:
      'Dois blends de carne maturada, maionese de trufa, queijo curado e brioche artesanal.',
    priceCents: 3200,
    imageUrl: img('burger-truffle'),
    stock: 10,
    active: true,
    optionGroups: [
      meat,
      {
        id: 'g3',
        name: 'Molho extra',
        min: 0,
        max: 1,
        choices: [
          choice('o6', 'Maionese de alho', 600),
          choice('o7', 'Cheddar cremoso', 600),
        ],
      },
    ],
    addons: [choice('a4', 'Cogumelos grelhados', 300)],
    removableIngredients: ['Rúcula'],
  },
  {
    id: 'i4',
    categoryId: 'c1',
    name: 'Kimchi & Costelinha',
    description:
      'Blend de carne, costelinha de porco braseada, kimchi e gochujang.',
    priceCents: 3600,
    imageUrl: img('burger-kimchi'),
    stock: 0,
    active: true,
    optionGroups: [meat],
    addons: [],
    removableIngredients: ['Kimchi'],
  },
  {
    id: 'i7',
    categoryId: 'c2',
    name: 'Batata Rústica',
    description:
      'Batatas cortadas à mão, fritas em sebo bovino e finalizadas com alecrim.',
    priceCents: 1400,
    imageUrl: img('fries'),
    stock: 40,
    active: true,
    optionGroups: [
      {
        id: 'g6',
        name: 'Molho',
        min: 1,
        max: 1,
        choices: [
          choice('o14', 'Maionese de ervas'),
          choice('o15', 'Cheddar', 300),
        ],
      },
    ],
    addons: [],
    removableIngredients: ['Alecrim'],
  },
  {
    id: 'i8',
    categoryId: 'c2',
    name: 'Tots de Trufa',
    description: 'Bolinhas crocantes de batata com parmesão e óleo de trufa.',
    priceCents: 1800,
    imageUrl: img('tots'),
    stock: 25,
    active: true,
    optionGroups: [],
    addons: [choice('a5', 'Molho trufado', 400)],
    removableIngredients: [],
  },
  {
    id: 'i9',
    categoryId: 'c2',
    name: 'Onion Rings',
    description: 'Anéis de cebola empanados na cerveja, com molho picante.',
    priceCents: 1600,
    imageUrl: img('rings'),
    stock: 25,
    active: true,
    optionGroups: [],
    addons: [],
    removableIngredients: [],
  },
  {
    id: 'i5',
    categoryId: 'c3',
    name: 'Ginger Beer',
    description: 'Refrigerante artesanal de gengibre, 350 ml.',
    priceCents: 600,
    imageUrl: img('ginger-beer'),
    stock: 100,
    active: true,
    optionGroups: [
      {
        id: 'g4',
        name: 'Sabor',
        min: 1,
        max: 1,
        choices: [
          choice('o8', 'Original'),
          choice('o9', 'Limão'),
          choice('o10', 'Maracujá'),
        ],
      },
    ],
    addons: [],
    removableIngredients: [],
  },
  {
    id: 'i6',
    categoryId: 'c3',
    name: 'Milk-shake de Chocolate',
    description: 'Sorvete artesanal batido com chocolate belga, 400 ml.',
    priceCents: 1800,
    imageUrl: img('shake-chocolate'),
    stock: 30,
    active: true,
    optionGroups: [
      {
        id: 'g5',
        name: 'Cobertura',
        min: 1,
        max: 2,
        choices: [
          choice('o11', 'Chantilly'),
          choice('o12', 'Granulado'),
          choice('o13', 'Calda de caramelo'),
        ],
      },
    ],
    addons: [],
    removableIngredients: [],
  },
  {
    id: 'i10',
    categoryId: 'c3',
    name: 'Água Mineral',
    description: 'Água mineral gelada, 500 ml.',
    priceCents: 400,
    imageUrl: img('water'),
    stock: 200,
    active: true,
    optionGroups: [
      {
        id: 'g7',
        name: 'Tipo',
        min: 1,
        max: 1,
        choices: [choice('o16', 'Sem gás'), choice('o17', 'Com gás')],
      },
    ],
    addons: [],
    removableIngredients: [],
  },
  {
    id: 'i11',
    categoryId: 'c3',
    name: 'Refrigerante',
    description: 'Refrigerante gelado, lata de 350 ml.',
    priceCents: 600,
    imageUrl: img('soda'),
    stock: 120,
    active: true,
    optionGroups: [
      {
        id: 'g8',
        name: 'Sabor',
        min: 1,
        max: 1,
        choices: [
          choice('o18', 'Coca-Cola'),
          choice('o19', 'Coca-Cola Zero'),
          choice('o20', 'Guaraná'),
          choice('o21', 'Limão'),
        ],
      },
    ],
    addons: [],
    removableIngredients: [],
  },
  {
    id: 'i12',
    categoryId: 'c3',
    name: 'Chá Gelado',
    description: 'Chá preto gelado com rodelas de limão, 400 ml.',
    priceCents: 800,
    imageUrl: img('iced-tea'),
    stock: 60,
    active: true,
    optionGroups: [
      {
        id: 'g9',
        name: 'Sabor',
        min: 1,
        max: 1,
        choices: [choice('o22', 'Limão'), choice('o23', 'Pêssego')],
      },
    ],
    addons: [],
    removableIngredients: [],
  },
  {
    id: 'i13',
    categoryId: 'c4',
    name: 'Sundae de Chocolate',
    description:
      'Sorvete de creme com calda quente de chocolate e raspas, servido na panelinha.',
    priceCents: 1600,
    imageUrl: img('sundae'),
    stock: 25,
    active: true,
    optionGroups: [],
    addons: [choice('a6', 'Calda extra', 200)],
    removableIngredients: [],
  },
  {
    id: 'i14',
    categoryId: 'c4',
    name: 'Cheesecake de Mirtilo',
    description: 'Fatia de cheesecake cremoso com geleia de mirtilo.',
    priceCents: 1500,
    imageUrl: img('cheesecake'),
    stock: 20,
    active: true,
    optionGroups: [],
    addons: [],
    removableIngredients: [],
  },
];

// bairro → distância (km) até a unidade
export const zones = [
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
];
export const feeBands = [
  { upToKm: 2, feeCents: 500 },
  { upToKm: 4, feeCents: 800 },
  { upToKm: 8, feeCents: 1200 },
];
export const freeShippingMinCents = 8000;

// Onde o cliente retira o pedido na loja. O admin edita em /admin/entrega.
export const pickup = {
  cep: '85892-000',
  neighborhood: 'Centro',
  street: 'Avenida Brasil',
  number: '1000',
  complement: null as string | null,
  instructions: 'Retire no balcão e informe o número do pedido.' as
    string | null,
};

// Aberto o dia todo, para a demonstração funcionar a qualquer hora. O admin edita em /admin/horarios.
export const openingHours: OpeningHourView[] = Array.from(
  { length: 7 },
  (_, day) => ({
    day,
    closed: false,
    open: '00:00',
    close: '23:59',
  }),
);

const base = {
  startsAt: '2020-01-01',
  maxUsesPerCustomer: 10,
  active: true,
  used: 0,
};
export const coupons: (CouponRule & { id: string })[] = [
  {
    ...base,
    id: 'cp1',
    code: 'BEMVINDO10',
    kind: 'PERCENT',
    value: 10,
    capCents: 1500,
    minOrderCents: 3000,
    freeShipping: false,
    expiresAt: '2030-01-01',
    maxUses: 100,
  },
  {
    ...base,
    id: 'cp2',
    code: 'FRETEGRATIS',
    kind: 'FIXED',
    value: 0,
    minOrderCents: 4000,
    freeShipping: true,
    expiresAt: '2030-01-01',
    maxUses: 100,
  },
  {
    ...base,
    id: 'cp3',
    code: 'DESC5',
    kind: 'FIXED',
    value: 500,
    minOrderCents: 2500,
    freeShipping: false,
    expiresAt: '2030-01-01',
    maxUses: 100,
  },
  {
    ...base,
    id: 'cp4',
    code: 'EXPIRADO',
    kind: 'FIXED',
    value: 500,
    minOrderCents: 0,
    freeShipping: false,
    expiresAt: '2020-01-02',
    maxUses: 100,
  },
];

export const DEMO_PASSWORD = '123456';
export const users = [
  {
    id: 'u1',
    name: 'Cliente Demo',
    email: 'cliente@demo.com',
    phone: '(45) 90000-0001',
    role: 'CLIENTE' as const,
  },
  {
    id: 'u2',
    name: 'Cozinheiro Demo',
    email: 'cozinha@demo.com',
    phone: '(45) 90000-0002',
    role: 'COZINHEIRO' as const,
  },
  {
    id: 'u3',
    name: 'Entregador Demo',
    email: 'entregador@demo.com',
    phone: '(45) 90000-0003',
    role: 'ENTREGADOR' as const,
  },
  {
    id: 'u5',
    name: 'Entregador Dois',
    email: 'entregador2@demo.com',
    phone: '(45) 90000-0005',
    role: 'ENTREGADOR' as const,
  },
  {
    id: 'u4',
    name: 'Admin Demo',
    email: 'admin@demo.com',
    phone: '(45) 90000-0004',
    role: 'ADMIN' as const,
  },
];
export const demoAddress = {
  id: 'ad1',
  userId: 'u1',
  cep: '85892-000',
  neighborhood: 'Centro',
  street: 'Rua das Flores',
  number: '100',
};
