# StockFlow — Inventory Management System

[English](README.md) | [Português (Brasil)](README.pt-BR.md)

**Status:** UNISUL academic project. The current `main` revision passed GitHub Actions and SonarQube Cloud Quality Gate on 30 November 2026.

StockFlow is a web-based inventory management application with a React interface, a Node.js/Express API, and a PostgreSQL database managed through Prisma.

## Implemented features

- Database-backed session authentication using an HttpOnly cookie and Argon2id password hashing.
- Per-user language preference: English (`en`) or Brazilian Portuguese (`pt-BR`).
- Product creation, lookup, editing, and soft deactivation.
- Category and supplier management.
- Stock entries and exits recorded in a unified movement history.
- Transactional stock updates, prevention of negative balances, and protection against concurrent exits.
- User administration with `ADMIN`, `MANAGER`, and `OPERATOR` roles.
- Dashboard metrics, recent movements, entry/exit summaries, and category distribution.
- Persisted reports: inventory overview, movement history, and low-stock snapshots.
- Report history and CSV export from persisted report details.
- Web screens for Dashboard, Inventory, Categories, Stock Movements, Suppliers, Reports, Users, and Settings.

## Future improvements

StockFlow has a documented roadmap for future development. Proposed enhancements include physical stocktaking, purchase orders and receiving, barcode scanning, multiple warehouses, replenishment alerts, inventory costing, batch and expiration-date tracking, audit trails, and expanded analytics.

These items are **planned improvements**, not a description of features currently implemented.

📄 **[Read the Future Improvements & Product Roadmap](docs/StockFlow_Future_Improvements_EN.pdf)**

## Technology stack

| Layer | Technology |
|---|---|
| Runtime | Node.js 24 |
| Language | TypeScript 7 |
| Frontend | React 19, Vite 8 |
| API | Express 5 |
| Database | PostgreSQL 16 |
| ORM and migrations | Prisma 7 |
| Validation | Zod 4 |
| Backend tests | Vitest 5, Supertest |
| Load-test tooling | k6 |
| CI | GitHub Actions |
| Static analysis | SonarQube Cloud |

## Architecture and data model

The backend separates routes, controllers, services, repositories, middleware, and types. Prisma defines the relational schema and migrations. The frontend separates layout components, shared UI primitives, feature screens, and shared libraries.

The database contains eight models: `User`, `Session`, `Category`, `Product`, `StockMovement`, `Supplier`, `Report`, and `ReportStockMovement`. Three enums define user roles, movement types, and report types. `StockMovement` represents both entries and exits through `ENTRY` and `EXIT`. Reports persist JSONB snapshots in `Report.details`; `ReportStockMovement` associates movements included in movement-history reports.

### Main business rules and permissions

- Product SKUs are unique.
- Movement quantities must be positive integers.
- `ENTRY` increases stock; `EXIT` decreases it.
- An exit cannot exceed available stock.
- Stock updates and movement creation run in the same transaction.
- Product, category, and supplier maintenance requires `ADMIN` or `MANAGER`.
- User administration is restricted to `ADMIN`.
- Report routes require `ADMIN` or `MANAGER`.
- Authenticated users can use the stock-movement workflows allowed by the application.

## Local setup

### Requirements

- Node.js 24 and npm.
- PostgreSQL 16 or a compatible version.

### Backend

```powershell
cd backend
npm ci
```

Create `backend/.env` from `.env.example`. Configure `DATABASE_URL` and `DIRECT_URL` for the same local database, as well as `PORT` and `CORS_ORIGINS`. Do not commit `.env`. Then run:

```powershell
npx prisma generate
npx prisma migrate deploy
npm run dev
```

The API listens on `http://localhost:3333` by default.

### Frontend

In a separate terminal:

```powershell
cd frontend
npm ci
npm run dev
```

Vite listens on `http://localhost:5173` by default. Keep the backend and PostgreSQL running to use the complete application.

## Verification

Backend (`backend/`):

```powershell
npm run typecheck
npm run build
npm test
npm run test:system
```

Frontend (`frontend/`):

```powershell
npm run typecheck
npm run test:run
npm run build
```

The GitHub Actions workflow runs backend migrations, typecheck, build, automated tests, system tests, and SonarQube Cloud analysis. The frontend has an independent typecheck, test, and build job.

The verified run for commit `12473f9` completed successfully:
- Backend: 288 unit/integration tests across 34 files and 15 system tests passed.
- Backend Vitest coverage: 95.14% statements, 87.47% branches, 97.39% functions, and 95.56% lines.
- Frontend: 21 tests across 5 files passed.
- SonarQube Cloud: Quality Gate passed; overall-code coverage 92.6%; duplication 0%; Security, Reliability, and Maintainability ratings A.

Vitest coverage and SonarQube Cloud coverage are different measurements and must not be presented as interchangeable.

## Performance testing

The k6 scripts are located in `backend/performance/` and require the isolated local database `stockflow_perf`. Read `backend/performance/README.md` before preparing data, running load, or cleaning up.

One `GET /products` execution was measured with 100 synthetic products and up to 50 virtual users: 104,805 requests, 100% of checks passed, 268.12 requests/second, 60.38 ms average, p95 174.56 ms, and p99 230.65 ms. This is one execution of one scenario; it is not a complete load, stress, or scalability assessment. Do not run these scripts against development, CI, or production databases.

## Documentation

- `docs/requisitos.en.md`: functional and non-functional requirements and implementation status.
- `docs/test-plan/plano-de-testes.en.md`: test strategy, acceptance criteria, and quality evidence.
- `docs/banco-de-dados/dicionario-de-dados.en.md`: data dictionary derived from the Prisma schema and migrations.
- `docs/modelagem/README.en.md`: use-case, class, sequence, process, and relational-model diagrams.
- `docs/security.en.md`: authentication, session, and HTTP security controls.
- `backend/prisma/schema.prisma`: source of truth for the implemented relational model.
