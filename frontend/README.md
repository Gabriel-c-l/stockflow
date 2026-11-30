# StockFlow Frontend

[English](README.md) | [Português (Brasil)](README.pt-BR.md)

The frontend is a React 19 and TypeScript application built with Vite 8. It communicates with the StockFlow API through the `/api` proxy during local development.

## Requirements

- Node.js 24 (the same runtime line used by the backend).
- npm.
- StockFlow API running at `http://localhost:3333`.
- PostgreSQL available to the backend.

## Setup

```powershell
cd frontend
npm ci
Copy-Item .env.example .env
npm run dev
```

Vite serves the app at `http://localhost:5173`. Requests to `/api/*` are proxied to the backend, with the `/api` prefix removed. Set `VITE_API_PROXY_TARGET` when the API runs elsewhere. Browser requests include credentials because authentication uses an HttpOnly session cookie.

The backend CORS allowlist must include `http://localhost:5173` through `CORS_ORIGINS`.

## Features

- Login and session management.
- User-specific language preference: English (`en`) and Brazilian Portuguese (`pt-BR`).
- Dashboard and inventory overview.
- Product, category, supplier, and user administration according to role permissions.
- Stock entry and exit workflows and movement history.
- Persisted inventory, movement-history, and low-stock reports.
- Report history and CSV export.
- Settings and light/dark theme support.

## Scripts

- `npm run dev` — start the development server.
- `npm run typecheck` — run TypeScript project checks.
- `npm run test:run` — run the frontend Vitest suite once.
- `npm run build` — typecheck and create a production build.
- `npm run preview` — preview the production build.

## Structure

```text
src/
├── app/                 # Application routes and composition
├── components/
│   ├── layout/          # Sidebar, topbar, and application shell
│   └── ui/              # Shared UI primitives
├── features/
│   ├── auth/
│   ├── categories/
│   ├── dashboard/
│   ├── products/
│   ├── reports/
│   ├── settings/
│   ├── stock-movements/
│   ├── suppliers/
│   └── users/
├── lib/                 # API client, domain types, i18n, and helpers
├── styles/              # Global styles and design tokens
└── main.tsx
```

## API integration and test status

The API client is integrated with the backend routes for authentication, dashboard, products, categories, suppliers, stock movements, users, and reports. Access control is enforced by backend middleware; frontend visibility is not the security boundary.

The current frontend Vitest suite contains five files and 21 tests covering utilities, dates, internationalization, permissions, and report helpers. In GitHub Actions run #31 (commit `12473f9`), frontend typecheck, tests, and build passed. These tests do not cover every screen with browser-level end-to-end interactions; broader UI tests remain a recommended improvement.
