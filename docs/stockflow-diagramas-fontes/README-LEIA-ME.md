# Fontes editáveis dos diagramas — StockFlow

[English](README.en.md) | [Português (Brasil)](README-LEIA-ME.md)

Este pacote contém os arquivos-fonte para gerar/revisar os diagramas do StockFlow.
As fontes foram organizadas em PlantUML e BPMN 2.0. Não são imagens estáticas.

## Conteúdo

### PlantUML — abrir em PlantText ou extensão PlantUML do VS Code

1. `plantuml/01-modelo-relacional.puml` — ER relacional com os oito modelos persistidos, PK/FK e cardinalidades.
2. `plantuml/02-diagrama-de-classes.puml` — classes de domínio, atributos, enums e associações.
3. `plantuml/03-casos-de-uso.puml` — atores ADMIN, MANAGER e OPERATOR; permissões alinhadas às rotas.
4. `plantuml/04-sequencia-movimentacao-estoque.puml` — entrada/saída, transação, saldo condicional, rollback e HTTP 409.
5. `plantuml/05-sequencia-geracao-relatorio.puml` — autorização, três tipos de relatório, snapshot JSONB, associações e CSV.

Para gerar cada diagrama:
- Acesse https://www.planttext.com/.
- Abra o arquivo `.puml` no editor de texto e copie o conteúdo inteiro.
- Cole no editor do PlantText e gere a visualização.
- Exporte a imagem em SVG (preferível para documento) ou PNG.

### BPMN 2.0 — abrir em bpmn.io

- `bpmn/06-processo-gestao-estoque.bpmn`
- Acesse https://demo.bpmn.io/.
- Use **Open Diagram** e selecione o arquivo `.bpmn`.
- O arquivo inclui o modelo BPMN e as coordenadas de desenho (BPMN DI), portanto deve abrir com o layout já organizado.

## Fonte de verdade e regras representadas

Os diagramas de dados são derivados de `backend/prisma/schema.prisma` na versão após a migration `20261127180000_add_reports`, com os modelos:
`User`, `Session`, `Category`, `Product`, `StockMovement`, `Supplier`, `Report` e `ReportStockMovement`.

Relacionamentos principais:
- `User 1 — 0..* Session`; `Session.userId` é obrigatório.
- `Category 0..1 — 0..* Product`; `Product.categoryId` é opcional.
- `Product 1 — 0..* StockMovement`; `StockMovement.productId` é obrigatório.
- `User 0..1 — 0..* StockMovement`; `performedById` é opcional.
- `Supplier 0..1 — 0..* StockMovement`; `supplierId` é opcional.
- `User 0..1 — 0..* Report`; `generatedById` é opcional no banco. A API de geração recebe o usuário autenticado.
- `Report 1 — 0..* ReportStockMovement` e `StockMovement 1 — 0..* ReportStockMovement`; a entidade associativa tem PK composta (`reportId`, `movementId`).

Permissões conferidas nas rotas do backend:
- As rotas `/reports` exigem autenticação e perfil `ADMIN` ou `MANAGER`.
- As rotas de manutenção de produtos, categorias e fornecedores exigem `ADMIN` ou `MANAGER`.
- As rotas `/users` exigem `ADMIN`.
- As rotas `/stock-movements` exigem autenticação; não há `authorize(role)` específico nelas.

## Importante antes da entrega

- Compare sempre as fontes com a versão final do `schema.prisma` e das rotas.
- O ER e as classes mostram o modelo persistido; não representam controllers, DTOs ou telas.
- `Report.details` é JSONB; o CSV é produzido pelo frontend a partir dos detalhes persistidos.
- `ReportStockMovement` materializa quais movimentos compõem relatórios `MOVEMENT_HISTORY`; não relaciona cada relatório de inventário a todas as movimentações.
- O BPMN é um modelo de processo. Os diagramas UML de sequência mostram interações técnicas entre frontend, middleware, controller, service, repository e banco.
- Após exportar as figuras, faça uma leitura visual final: conferir se rótulos, conectores e textos não se sobrepõem antes de inserir nos PDFs acadêmicos.
