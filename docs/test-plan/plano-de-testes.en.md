# StockFlow Test Plan

[English](plano-de-testes.en.md) | [Português (Brasil)](plano-de-testes.md)

**Course:** Software Quality Assurance (GQS) — UNISUL
**Project:** StockFlow — Inventory Management System
**Reference version:** commit `12473f9` (`fix: provide direct database URL in CI`), validated in GitHub Actions on 30 November 2026.
**Date of latest automated evidence:** 30 November 2026.

## 1. Objective

This plan defines how StockFlow quality is verified, defects are recorded, coverage is measured, static analysis is performed, and reproducible evidence is produced for the A3 assignment. The objectives are to:

- verify functional requirements and business rules;
- validate integration among the interface, API, Prisma, and PostgreSQL;
- prevent regressions as the project evolves;
- verify transactional integrity and access control;
- automate typecheck, build, tests, and static analysis in GitHub Actions;
- evaluate performance and usability using their own evidence, without inferring them from functional tests.

### Context of the term “legacy system”

The A3 assignment uses the term “legacy system”. StockFlow, however, was created as an academic project for this A3; there is no documented production operation or maintenance history for an older version. This plan treats the existing implementation as a partially built baseline that must be preserved and tested as it evolves. The academic interpretation of the term should be confirmed with the professor, without inventing a production history.

## 2. Test scope

### 2.1 Implemented scope

**Backend and database:**

- health check (`GET /health`);
- authentication, logout, current session, and language preference;
- product creation, listing, lookup, editing, and deactivation;
- category and supplier operations;
- user administration and role authorization;
- stock entries and exits through `StockMovement`;
- movement-history lookup;
- dashboard totals, categories, and recent movements;
- input validation, error handling, CORS, and security headers;
- PostgreSQL persistence through Prisma, schema, and migrations;
- stock integrity, including concurrent exits and rejection of insufficient stock.

**Frontend:**

- existing typecheck, build, and unit tests;
- `en`/`pt-BR` internationalization;
- light/dark theme behavior, manually reviewed by the developer;
- login, dashboard, inventory, categories, movements, suppliers, users, and settings workflows still need broader automated UI tests.

**Quality and automation:**

- Vitest coverage with a configured 75% minimum for statements, branches, functions, and lines;
- GitHub Actions for backend and frontend validation;
- SonarQube Cloud with LCOV import and a job that fails when the Quality Gate is rejected.

### 2.2 Not implemented or still pending

- formal usability testing and a complete k6 load-test report have not been produced;
- load, stress, and scalability scenarios beyond the single recorded measurement have not been executed;
- formal usability validation with participants;
- browser end-to-end tests covering every frontend workflow;
- frontend analysis in the same SonarCloud Quality Gate: it was evaluated, but inclusion remains pending until suitable frontend LCOV instrumentation and interface coverage are available; the frontend CI job is validated independently;
- production deployment and monitoring.

## 3. Technical context and architecture

StockFlow is a web application with a React/Vite frontend, Node.js/Express API, and PostgreSQL managed by Prisma. The backend uses routes, controllers, services, and repositories, plus middleware and Zod validation. The frontend separates layout/UI components, feature screens, and shared libraries.

Main technologies:

- Node.js 24 and TypeScript;
- React 19 and Vite 8;
- Express 5;
- PostgreSQL 16 and Prisma 7;
- Zod 4;
- Vitest 5 and Supertest;
- k6 for planned load scenarios;
- GitHub Actions for continuous integration;
- SonarQube Cloud for static analysis.

### 3.1 Relational model

The Prisma schema contains eight models:

| Model | Responsibility |
|---|---|
| `User` | User/employee identity, role, email, password hash, language, and status |
| `Session` | Authenticated session, token hash, expiration, and revocation |
| `Category` | Product classification |
| `Product` | Product record, price, balance, minimum stock, unit, and location |
| `StockMovement` | Unified history of entries and exits |
| `Supplier` | Supplier record and association with movements |
| `Report` | Persisted report snapshot (`details JSONB`) |
| `ReportStockMovement` | N:N association between movement-history reports and movements |

Entries and exits are distinguished by `StockMovementType` (`ENTRY`/`EXIT`), not by separate tables. `StockMovement` can reference a product, supplier, responsible user, unit cost, and recipient.

### 3.2 Comparison with the A3 theme

| Theme element | Observed implementation | Status |
|---|---|---|
| Products | `Product` has identifier, name, category, price, quantity, SKU, description, minimum stock, unit, and location | Implemented |
| Entries | `StockMovement` with `type=ENTRY`, product, quantity, date, optional supplier, and unit cost | Implemented |
| Exits | `StockMovement` with `type=EXIT`, product, quantity, date, and recipient | Implemented |
| Employees | Represented by `User`, with name, role, email/login, and password stored as a hash | Implemented as users; confirm with the professor whether a separate `Employee` table is required |
| Reports | `Report` persists inventory, movement-history, and low-stock snapshots; `ReportStockMovement` links the movements included in movement-history reports | Implemented |

Reports are independent from the dashboard. The interface can generate, list, open, and export CSV from persisted snapshots.

## 4. Test strategy

### 4.1 Unit tests

Unit tests cover services, repositories, controllers, validations, and isolated rules, using mocks for external dependencies where appropriate. The current suite includes tests for `report.service`, `report.controller`, report types, and the other modules. In the latest verified run, all 288 backend unit/integration tests across 34 files passed.

### 4.2 Integration tests

Integration tests use Supertest and a real PostgreSQL database to validate routes, controllers, services, repositories, Prisma, and persistence. They cover authentication, users, products, categories, suppliers, and movements.

### 4.3 System tests

System tests run the compiled server as an independent process and send real HTTP requests. The suite validates health checks, product creation and lookup, entry, exit, balance, insufficient-stock rejection, history, inventory-report generation and persistence, movement-history associations, and concurrent exits. All 15 system tests passed in GitHub Actions run #31.

### 4.4 Frontend tests

The frontend has five Vitest test files: `cn`, `date-value`, `i18n`, `permissions`, and `reports-utils`. All 21 tests passed in the latest verified run. CI runs typecheck, tests, and build in an independent job. Component tests and critical workflow tests should be expanded, preferably using a DOM environment and interaction tests, before frontend coverage is added to the backend SonarCloud Quality Gate.

### 4.5 Regression tests

Every fix must preserve or expand the tests that demonstrate its behavior. After changes, run backend typecheck, build, unit/integration tests, and system tests, as well as frontend typecheck, tests, and build. GitHub Actions repeats these checks on pushes and pull requests to `main`.

### 4.6 Performance and scalability

Configured scenarios include `GET /products`, `GET /products/:id`, `POST /products`, `POST /stock-movements` (entry and exit), `GET /reports`, `GET /reports/:id`, and `POST /reports`. The `GET /products` scenario was executed against the isolated `stockflow_perf` database with 100 synthetic products and concurrency stages of 1, 5, 10, 25, and 50 VUs. It lasted 6m30.9s and recorded 104,805 requests, 104,775 checks passed (100%), throughput of 268.12 req/s, average of 60.38 ms, p50 of 31.93 ms, p95 of 174.56 ms, p99 of 230.65 ms, and a maximum of 815.95 ms. The summary is stored in `docs/test-plan/evidencias/get-products-execution-1-summary.json`. This scenario was run once; the other scenarios and repetitions remain pending. There are no quantitative acceptance thresholds, so the results describe the observed measurement and do not certify scalability.

Before running the remaining scenarios, define with the professor or document as a technical hypothesis:

- number of products and movements at each volume;
- VU levels and duration of each stage;
- number of independent repetitions;
- metrics to record: average, p50, p95, p99, requests per second, error rate, and timeouts;
- acceptance criteria and test-environment limitations.

The concurrent-exit scenario proves integrity for one specific case; it does not measure throughput or scalability capacity.

### 4.7 Prototyping and usability

The developer confirmed that a Figma prototype exists. The prototype link should be added to the repository/documentation for academic traceability. No formal usability-test report with participants has been presented; the developer's manual review does not replace this evidence.

The evaluation should define representative tasks (create a product, query stock, register an entry, register an exit, and query history) and record participants without sensitive data, success/failure, time, errors, need for assistance, and comments. Results must be documented, not assumed.

### 4.8 Security

The strategy covers session authentication, Argon2id, token-hash storage, HttpOnly cookies, CSRF, CORS, role-based authorization, login rate limiting, validation, and static analysis. CORS must not be described as an authentication mechanism.

## 5. Test environment and data

The backend requires Node.js 24, npm, PostgreSQL, `DATABASE_URL`, and `DIRECT_URL`; both must point to the intended target database for the operation. CI uses a disposable PostgreSQL 16 service. The standard process includes `npm ci`, `npx prisma generate`, `npx prisma migrate deploy`, typecheck, build, and tests.

Test data must be synthetic. Integration/system tests create and remove their own records using controlled identifiers/prefixes. Local `.env` files and database backups must not be committed or included in delivery packages. k6 tests must use only the isolated local `stockflow_perf` database, never the development or production database.

## 6. Tools

| Tool | Use |
|---|---|
| Vitest | Unit/integration tests, mocks, and coverage |
| Supertest | HTTP requests in the integration suite |
| Node.js `fetch` | System tests against a real server |
| Prisma | Database access and migrations |
| PostgreSQL | Persistence and transaction testing |
| k6 | Planned load tests |
| GitHub Actions | Backend and frontend CI |
| SonarQube Cloud | Static analysis, imported coverage, duplication, and Quality Gate |
| GitHub Issues | Defect and task tracking |

## 7. Responsibilities and test traceability

StockFlow was developed individually. Gabriel Corrêa Lopes was responsible for development, tests, quality assurance, continuous integration, and project documentation.

| Responsible person | Feature/delivery | Related unit-test files |
|---|---|---|
| Gabriel Corrêa Lopes | Authentication, sessions, and access security | [auth-security](../../backend/src/auth-security.unit.test.ts), [auth.controller](../../backend/src/auth.controller.unit.test.ts), [auth.middleware](../../backend/src/auth.middleware.unit.test.ts), [auth.service](../../backend/src/auth.service.unit.test.ts), [authorize](../../backend/src/authorize.unit.test.ts), [password-auth](../../backend/src/password-auth.unit.test.ts), [login-rate-limit](../../backend/src/login-rate-limit.unit.test.ts), [bootstrap-admin](../../backend/src/bootstrap-admin.unit.test.ts), [auth.repository](../../backend/src/repositories/auth.repository.unit.test.ts) |
| Gabriel Corrêa Lopes | Users and account administration | [user.controller](../../backend/src/user.controller.unit.test.ts), [user.service](../../backend/src/user.service.unit.test.ts), [user.model](../../backend/src/user.model.test.ts), [user.repository](../../backend/src/repositories/user.repository.unit.test.ts) |
| Gabriel Corrêa Lopes | Products, categories, and suppliers | [product.controller](../../backend/src/product.controller.unit.test.ts), [product.service](../../backend/src/product.service.unit.test.ts), [category.controller](../../backend/src/category.controller.unit.test.ts), [category.service](../../backend/src/category.service.unit.test.ts), [supplier.controller](../../backend/src/supplier.controller.unit.test.ts), [supplier.repository](../../backend/src/supplier.repository.unit.test.ts), [supplier.service](../../backend/src/supplier.service.unit.test.ts), [supplier.types](../../backend/src/supplier.types.unit.test.ts) |
| Gabriel Corrêa Lopes | Dashboard and indicators | [dashboard.service](../../backend/src/dashboard.service.unit.test.ts), [dashboard.controller](../../backend/src/controllers/dashboard.controller.unit.test.ts) |
| Gabriel Corrêa Lopes | Entries, exits, balance, and stock integrity | [stock-movement.service](../../backend/src/stock-movement.service.unit.test.ts) |
| Gabriel Corrêa Lopes | Persisted reports and access rules | [report.controller](../../backend/src/report.controller.unit.test.ts), [report.service](../../backend/src/report.service.unit.test.ts), [report.types](../../backend/src/report.types.unit.test.ts) |
| Gabriel Corrêa Lopes | Frontend utilities, permissions, and internationalization | [cn](../../frontend/tests/cn.test.ts), [date-value](../../frontend/tests/date-value.test.ts), [i18n](../../frontend/tests/i18n.test.ts), [permissions](../../frontend/tests/permissions.test.ts), [reports-utils](../../frontend/tests/reports-utils.test.ts) |

Integration and system-test files complement the unit-test references: `auth.integration.test.ts`, `categories.test.ts`, `products.test.ts`, `stock-movement.test.ts`, `user.routes.integration.test.ts`, `server.test.ts`, and `system/stockflow.system.test.ts`. They validate cross-component workflows and real requests and must not be classified as unit tests.

## 8. Available execution evidence

The results below correspond to the Reports-enabled version in GitHub Actions run #31, commit `12473f9`, on 30 November 2026:

| Suite/check | Result |
|---|---:|
| Backend — unit and integration tests | 288 tests across 34 files, all passed |
| Backend — system tests | 15 tests, all passed |
| Backend — typecheck and build | Passed |
| Backend — global Vitest coverage | 95.14% statements; 87.47% branches; 97.39% functions; 95.56% lines |
| Frontend — tests | 21 tests across 5 files, all passed |
| Frontend — typecheck and build | Passed |
| k6 — `GET /products` | 104,805 requests; 104,775 checks passed (100%); 268.12 req/s; 60.38 ms average; p50 31.93 ms; p95 174.56 ms; p99 230.65 ms; 815.95 ms maximum |

A total of 324 tests passed across backend, system, and frontend suites. The k6 scenario ran once with 100 synthetic products, up to 50 VUs, and a duration of 6m30.9s. It does not represent three repetitions or prove general scalability.

The developer reported manually reviewing the main Reports flows, filters, and the English interface. The Reports option does not appear for `OPERATOR`; the API also restricts routes to `ADMIN` and `MANAGER`. In run #31, the backend and frontend jobs passed and SonarCloud approved the Quality Gate.

### 8.1 SonarQube Cloud — evidence from commit `408edc6`

The historical analysis of commit `408edc6` failed the Quality Gate due to two new-code conditions. This record explains the evolution and does not represent the current state:

| Condition | Analysis result | Required limit | Status |
|---|---:|---:|---|
| New-code coverage | 71.71% | at least 80% | Failed |
| Duplicated new-code lines | 4.27% | at most 3% | Failed |

The dashboard showed zero new issues and zero accepted issues. The workflow log shows that the scanner submitted the report, waited for processing, and ended with `QUALITY GATE STATUS: FAILED` and exit code 3. This proves that the Quality Gate is connected to the CI job and that rejection causes the workflow to fail.

The scanner configuration:

- uses SonarCloud automatic test-file detection;
- keeps `performance/**` in static analysis but excludes it only from the coverage denominator because the Vitest LCOV report is produced for `src/`;
- excludes generated Prisma code and PostgreSQL migrations from source analysis;
- excludes operational scripts, test utilities, and type declarations from the coverage metric when they are not application code measured by Vitest;
- imports the LCOV report generated by Vitest.

Classifying `performance/` as test-related is consistent with its purpose: these are k6 scenarios and preparation/cleanup scripts, not code executed in the normal application flow. Duplication in these scenarios should be reduced through shared helpers, not by arbitrarily excluding production code.

The frontend has an independent CI job for typecheck, tests, and build. Its inclusion in the same Sonar Quality Gate was deferred until suitable LCOV instrumentation and UI coverage are available; backend coverage must not be presented as whole-project coverage.

**Status of the delivered version:** run #31, commit `12473f9`, logged `QUALITY GATE STATUS: PASSED`. The SonarCloud dashboard for `main` showed 92.6% overall-code coverage, 0.0% duplication, and A ratings for Security, Reliability, and Maintainability. Details are consolidated in section 8.2.

### 8.2 Quality reports and metrics

This summary distinguishes automated test results from SonarQube Cloud static-analysis metrics. The responsibility table above links features to unit-test files; section 8 records executed results.

| Dimension | Available evidence | Status of version `12473f9` |
|---|---|---|
| Features and tests | 288 backend tests in 34 files, 15 system tests, and 21 frontend tests in 5 files; 324 passed in total | Passed in CI run #31 |
| Backend Vitest coverage | 95.14% statements; 87.47% branches; 97.39% functions; 95.56% lines | Above the 75% minimum |
| Typecheck and build | Backend and frontend passed | Passed in CI #31 |
| Security | Security Rating A; 0 Security Issues; 0 Security Hotspots | Passed in SonarCloud dashboard |
| Reliability | Reliability Rating A; 0 Reliability Issues | Passed in SonarCloud dashboard |
| Maintainability | Maintainability Rating A; 0 Maintainability Issues | Passed in SonarCloud dashboard |
| Duplication | 0.0% density; 0 duplicated lines, 0 blocks, and 0 files | Passed in SonarCloud dashboard |
| Complexity | Cyclomatic Complexity 624; Cognitive Complexity 381 | Overall values shown by SonarCloud |
| SonarCloud coverage | 92.6% for overall code | Different metric from Vitest coverage |
| Quality Gate | Run #31: `QUALITY GATE STATUS: PASSED`; historical run #26: `FAILED` | Passed in the current version |

The historical analysis identified new-code coverage below the required limit and duplication above the limit as causes of rejection. Source/test classification, LCOV import, and scanner configuration were adjusted. Run #31 confirms that the current version passed the Quality Gate.

The ratings and values in this section were transcribed from the SonarCloud `main` dashboard on 30 November 2026. Cyclomatic and cognitive complexity are sums, not defect counts. Overall SonarCloud coverage must not be confused with backend Vitest coverage.

## 9. Acceptance criteria

For software quality, verify:

- at least 75% coverage for statements, branches, functions, and lines in the configured backend suite;
- SonarCloud Quality Gate passed, with evidence from the final run;
- analysis and treatment of security, reliability, and maintainability issues reported by Sonar;
- typecheck, build, unit/integration tests, and system tests passed;
- reproducible GitHub Actions CI, including the frontend job;
- a test report with results, limitations, defects found, and evidence.

Vitest coverage (generated by executing tests) and SonarCloud new-code coverage are different metrics and must be recorded separately.

## 10. Defect management

1. Record the failure, environment, reproduction steps, and evidence.
2. Open or update a GitHub Issue with expected and observed behavior.
3. Prioritize based on security, integrity, reliability, and usability impact.
4. Fix the problem without removing the test that exposed it.
5. Re-run affected tests, regression checks, typecheck, and build.
6. Close the Issue only after validation and link the commit/PR when applicable.

## 11. Schedule and deliverables

CI and the Quality Gate for version `12473f9` are approved. Remaining optional technical improvements include running other k6 scenarios and planned repetitions, formal usability testing with participants, and expanding automated frontend UI tests. The written report and GQS slides have been prepared; individual Ulife submission and administrative closure of the Issues must be completed.

According to the latest deadline update the student provided from Ulife:

- **30 November 2026, by 23:59:** individual upload of the GQS assignment to Ulife;
- **2 December 2026:** GQS A3 presentation.

The Database presentation is a separate activity and was reported for 30 November 2026.

## 12. Version control

Repository: [Gabriel-c-l/stockflow](https://github.com/Gabriel-c-l/stockflow).
Main branch: `main`.

The relevant structure includes `backend/src`, `backend/prisma`, `backend/performance`, `frontend/src`, `frontend/tests`, `docs/modelagem`, `docs/requisitos.md`, and `.github/workflows/ci.yml`. Observed commit prefixes include `feat:`, `test:`, `fix:`, `security:`, and `ci:`.
