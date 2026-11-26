# Backend (NestJS)

API REST do sistema de delivery. **Ainda é o esqueleto do projeto**: só há a configuração base (TypeORM, validação, Swagger, agendador) e o endpoint `GET /health`. A implementação segue o contrato fechado no front-end.

- Contrato de rotas, papéis e regras de negócio: [`../docs/contrato-api.md`](../docs/contrato-api.md)
- Requisitos: [`../docs/PRD-delivery.md`](../docs/PRD-delivery.md)
- Regras executáveis que a API deve cumprir (preço, cupom, frete, horário, avaliações): `../frontend/mocks/*.spec.ts`

## Rodar

```bash
cp ../.env.example ../.env   # ajuste DATABASE_URL e os segredos JWT
pnpm install
pnpm start:dev               # http://localhost:3000  ·  Swagger em /docs
pnpm test
```

## Observações

- Schema do banco **somente por migrations** (`synchronize: false`).
- Dinheiro em centavos inteiros; total sempre calculado no servidor.
- O stream SSE recebe o token em `?access_token=`: **não registrar essa URL em log**.
- Sem telemetria externa (LGPD).
