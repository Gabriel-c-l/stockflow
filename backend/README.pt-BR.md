# Backend do StockFlow

[English](README.md) | [Português (Brasil)](README.pt-BR.md)

O backend é uma API Node.js 24 / TypeScript construída com Express 5. Utiliza PostgreSQL por meio do Prisma 7 e valida os payloads das requisições com Zod.

## Requisitos

- Node.js 24.12.0 ou superior.
- npm.
- PostgreSQL 16 ou versão compatível.

## Configuração

```powershell
cd backend
npm ci
```

Copie `.env.example` para `.env` e configure pelo menos `DATABASE_URL`, `DIRECT_URL`, `PORT` e `CORS_ORIGINS`. No desenvolvimento local, `DATABASE_URL` e `DIRECT_URL` devem apontar para o mesmo banco de desenvolvimento. Não versione o `.env`.

```powershell
npx prisma generate
npx prisma migrate deploy
npm run dev
```

A API inicia, por padrão, em `http://localhost:3333`.

## Principais grupos de rotas

| Rota | Finalidade | Acesso |
|---|---|---|
| `/health` | Verificação de saúde | Pública |
| `/auth` | Login, logout, sessão atual e preferência de idioma | Login público; demais rotas exigem sessão |
| `/products` | CRUD de produtos, detalhes e histórico de movimentações | Autenticado; criar/editar/desativar exige `ADMIN` ou `MANAGER` |
| `/categories` | CRUD de categorias | Autenticado; mutações exigem `ADMIN` ou `MANAGER` |
| `/suppliers` | CRUD de fornecedores | Autenticado; mutações exigem `ADMIN` ou `MANAGER` |
| `/stock-movements` | Criar e listar movimentações | Autenticado |
| `/dashboard` | Resumo do dashboard | Autenticado |
| `/users` | Administração de usuários | Somente `ADMIN` |
| `/reports` | Criar, listar e consultar relatórios persistidos | `ADMIN` ou `MANAGER` |

## Detalhes da API de produtos

- `GET /products` aceita `search`, `status` (`active`, `inactive`, `all`), `page` e `pageSize` (1–100). A resposta contém `items` e `pagination`.
- `PATCH /products/:id` atualiza metadados como SKU, nome, descrição, preço, categoria, estoque mínimo, unidade e localização. O saldo é alterado por movimentações, não pela edição do produto.
- `DELETE /products/:id` realiza desativação lógica (`isActive = false`) e preserva o produto e seu histórico de movimentações.
- `GET /products/:id/movements` consulta o histórico de movimentações de um produto.

## Relatórios

O módulo persiste snapshots em `Report.details` (`JSONB`). Os tipos suportados são `INVENTORY_OVERVIEW`, `MOVEMENT_HISTORY` e `LOW_STOCK`. O tipo `MOVEMENT_HISTORY` registra os vínculos com as movimentações incluídas por meio de `ReportStockMovement`. A exportação CSV é realizada pelo frontend a partir do snapshot recuperado.

## Scripts e verificações de qualidade

```powershell
npm run typecheck
npm run build
npm test
npm run test:system
```

`npm test` executa a suíte Vitest unitária/de integração com cobertura. `npm run test:system` executa a suíte de testes de sistema HTTP.

## Segurança do ambiente

- Nunca versione `.env`, credenciais, tokens de sessão, dumps de banco ou credenciais de teste de desempenho.
- Use um banco local isolado chamado `stockflow_perf` somente para preparação, execução e limpeza dos testes k6.
- Leia `performance/README.md` antes de executar qualquer script de carga.
