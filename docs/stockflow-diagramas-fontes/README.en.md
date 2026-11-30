# Editable StockFlow Diagram Sources

[English](README.en.md) | [Português (Brasil)](README-LEIA-ME.md)

This package contains the source files used to generate and review StockFlow diagrams. The sources are organized as PlantUML and BPMN 2.0 files; they are not static images.

## Contents

### PlantUML — open with PlantText or the PlantUML VS Code extension

1. `plantuml/01-modelo-relacional.puml` — relational ER model with the eight persisted models, primary/foreign keys, and cardinalities.
2. `plantuml/02-diagrama-de-classes.puml` — domain classes, attributes, enums, and associations.
3. `plantuml/03-casos-de-uso.puml` — ADMIN, MANAGER, and OPERATOR actors; permissions aligned with routes.
4. `plantuml/04-sequencia-movimentacao-estoque.puml` — entry/exit, transaction, conditional balance update, rollback, and HTTP 409.
5. `plantuml/05-sequencia-geracao-relatorio.puml` — authorization, three report types, JSONB snapshot, associations, and CSV.

To render each diagram:
- Open https://www.planttext.com/.
- Open the `.puml` file in a text editor and copy its entire content.
- Paste it into PlantText and generate the preview.
- Export as SVG (preferred for documents) or PNG.

### BPMN 2.0 — open with bpmn.io

- `bpmn/06-processo-gestao-estoque.bpmn`
- Open https://demo.bpmn.io/.
- Choose **Open Diagram** and select the `.bpmn` file.
- The file includes the BPMN model and drawing coordinates (BPMN DI), so it should open with its arranged layout.

## Source of truth and represented rules

The data diagrams are derived from `backend/prisma/schema.prisma` after migration `20261127180000_add_reports`, with these models:
`User`, `Session`, `Category`, `Product`, `StockMovement`, `Supplier`, `Report`, and `ReportStockMovement`.

Main relationships:
- `User 1 — 0..* Session`; `Session.userId` is required.
- `Category 0..1 — 0..* Product`; `Product.categoryId` is optional.
- `Product 1 — 0..* StockMovement`; `StockMovement.productId` is required.
- `User 0..1 — 0..* StockMovement`; `performedById` is optional.
- `Supplier 0..1 — 0..* StockMovement`; `supplierId` is optional.
- `User 0..1 — 0..* Report`; `generatedById` is optional in the database. The report-generation API receives the authenticated user.
- `Report 1 — 0..* ReportStockMovement` and `StockMovement 1 — 0..* ReportStockMovement`; the associative entity has a composite primary key (`reportId`, `movementId`).

Permissions checked in backend routes:
- `/reports` routes require authentication and the `ADMIN` or `MANAGER` role.
- Product, category, and supplier maintenance routes require `ADMIN` or `MANAGER`.
- `/users` routes require `ADMIN`.
- `/stock-movements` routes require authentication; there is no additional `authorize(role)` check on them.

## Important before delivery

- Always compare the sources with the final `schema.prisma` and route definitions.
- The ER and class diagrams show persisted models; they do not represent controllers, DTOs, or screens.
- `Report.details` is JSONB; the frontend generates CSV from persisted details.
- `ReportStockMovement` materializes which movements are included in `MOVEMENT_HISTORY` reports; it does not associate every inventory report with every movement.
- The BPMN file is a process model. UML sequence diagrams show technical interactions among the frontend, middleware, controller, service, repository, and database.
- After exporting the figures, perform a final visual review to ensure labels, connectors, and text do not overlap before inserting them into academic PDFs.
