# StockFlow Backend

[English](README.md) | [Português (Brasil)](README.pt-BR.md)

The backend is a Node.js 24 / TypeScript API built with Express 5. It uses PostgreSQL through Prisma 7 and validates request payloads with Zod.

## Requirements

- Node.js 24.12.0 or later.
- npm.
- PostgreSQL 16 or a compatible release.

## Setup

```powershell
cd backend
npm ci
```

Copy `.env.example` to `.env` and configure at least `DATABASE_URL`, `DIRECT_URL`, `PORT`, and `CORS_ORIGINS`. For local development, `DATABASE_URL` and `DIRECT_URL` should point to the same development database. Do not commit `.env`.

```powershell
npx prisma generate
npx prisma migrate deploy
npm run dev
```

The API listens on `http://localhost:3333` by default.

## Main route groups

| Route | Purpose | Access |
|---|---|---|
| `/health` | Health check | Public |
| `/auth` | Login, logout, current session, language preference | Login is public; other routes require a session |
| `/products` | Product CRUD, product detail, movement history | Authenticated; create/update/deactivate requires `ADMIN` or `MANAGER` |
| `/categories` | Category CRUD | Authenticated; mutations require `ADMIN` or `MANAGER` |
| `/suppliers` | Supplier CRUD | Authenticated; mutations require `ADMIN` or `MANAGER` |
| `/stock-movements` | Create and list stock movements | Authenticated |
| `/dashboard` | Dashboard summary | Authenticated |
| `/users` | User administration | `ADMIN` only |
| `/reports` | Create, list, and retrieve persisted reports | `ADMIN` or `MANAGER` |

## Product API details

- `GET /products` accepts `search`, `status` (`active`, `inactive`, `all`), `page`, and `pageSize` (1–100). The response contains `items` and `pagination`.
- `PATCH /products/:id` updates product metadata such as SKU, name, description, price, category, minimum stock, unit, and location. Stock quantity is changed through stock movements, not by editing the product.
- `DELETE /products/:id` performs a soft deactivation (`isActive = false`) and preserves the product and its movement history.
- `GET /products/:id/movements` retrieves the movement history for a product.

## Reports

The report module persists snapshots in `Report.details` (`JSONB`). Supported types are `INVENTORY_OVERVIEW`, `MOVEMENT_HISTORY`, and `LOW_STOCK`. The `MOVEMENT_HISTORY` type records the included movement links through `ReportStockMovement`. CSV export is performed by the frontend from the retrieved snapshot.

## Scripts and quality checks

```powershell
npm run typecheck
npm run build
npm test
npm run test:system
```

`npm test` runs the Vitest unit/integration suite with coverage. `npm run test:system` runs the HTTP system-test suite.

## Environment safety

- Never commit `.env`, credentials, session tokens, database dumps, or performance-test credentials.
- Use an isolated local database named `stockflow_perf` only for k6 preparation, execution, and cleanup.
- Read `performance/README.md` before running any load-test script.
