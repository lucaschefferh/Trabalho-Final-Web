# Backend (NestJS)

API REST do sistema de delivery, implementando [`../docs/contrato-api.md`](../docs/contrato-api.md). Como rodar: ver o [README da raiz](../README.md). Swagger em `http://localhost:3000/docs`.

## Organização (`src/`)

Camadas: a requisição entra no **controller** (só rota, papel e DTO), que chama o **service** (regra de negócio e transações), que usa os **models** (TypeORM).

| Pasta | Conteúdo |
|---|---|
| `controllers/` | rotas HTTP e SSE, sem regra de negócio |
| `services/` | casos de uso, transações, eventos, gateway de pagamento |
| `models/` | entidades do TypeORM, uma por arquivo |
| `dtos/` | validação da entrada (class-validator) |
| `rules/` | regras puras: preço, cupom, frete, horário, estados, avaliação |
| `mappers/` | o que cada perfil recebe como resposta |
| `modules/` | módulos do Nest, um por funcionalidade |
| `guards/`, `decorators/` | autenticação e RBAC |
| `jobs/` | expiração de pedidos e outbox de e-mail |
| `templates/email/` | aparência e texto dos e-mails (HTML e texto) |
| `filters/`, `errors/`, `types/`, `utils/` | apoio |
| `database/` | conexão, migrations e seed |

## RBAC

Dois guards globais (`src/guards/`): `JwtAuthGuard` (401) e `RolesGuard` (403). **Negado por padrão**: toda rota precisa declarar `@Public()`, `@Roles('ADMIN', …)` ou `@AnyRole()`. O papel é lido do banco a cada requisição. Além do papel, há checagem de dono: o cliente só vê os próprios pedidos e o entregador só conclui a própria entrega.

Rota nova precisa entrar na matriz de `test/e2e/rbac.e2e-spec.ts`, senão o teste falha.

## Banco

Schema **somente por migrations** (`synchronize: false`), aplicadas ao subir. Para criar uma nova após mudar as entidades:

```bash
pnpm db:generate src/database/migrations/nome   # depois registre em src/database/migrations/index.ts
```

## Testes (`test/`)

| Pasta | O que testa | Como rodar (na raiz) |
|---|---|---|
| `test/unit/` | regras, services, guards e mappers, sem banco | `pnpm test` |
| `test/e2e/` | RBAC rota a rota, concorrência e fluxos no banco `delivery_test` | `pnpm db:start && pnpm test:e2e` |
| `test/postman/` | coleção da API contra o servidor rodando | `pnpm test:postman` |

**Postman:** importe `delivery.postman_collection.json` e `delivery.postman_environment.json`, escolha o ambiente *Delivery local* e rode a coleção inteira, na ordem (*Run collection*). Precisa da API no ar com os dados de demonstração e `DEMO_EXPOSE_CONFIRM_CODE=true` (desligado quando há e-mail real; ligue só para rodar a coleção). A coleção cria pedidos e usuários de teste; `pnpm seed --reset` limpa. `pnpm test:postman` baixa o Newman via `npx` na primeira vez.

## Observações

- Dinheiro em centavos inteiros; o total é sempre calculado no servidor.
- Eventos SSE são publicados só depois do commit, e ficam em memória (uma instância).
- O stream SSE recebe o token em `?access_token=`: **não registrar essa URL em log**.
- Sem telemetria externa (LGPD).
