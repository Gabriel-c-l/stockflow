# StockFlow — Sistema de Gestão de Estoque

[English](README.md) | [Português (Brasil)](README.pt-BR.md)

**Status:** Projeto acadêmico da UNISUL. A revisão atual da branch `main` foi aprovada pelo GitHub Actions e pelo Quality Gate do SonarQube Cloud em 30 de novembro de 2026.

O StockFlow é uma aplicação web de gestão de estoque com interface React, API Node.js/Express e banco PostgreSQL gerenciado pelo Prisma.

## Funcionalidades implementadas

- Autenticação por sessão persistida no banco, com cookie HttpOnly e hash de senha Argon2id.
- Preferência de idioma por usuário: inglês (`en`) ou português brasileiro (`pt-BR`).
- Cadastro, consulta, edição e desativação lógica de produtos.
- Gerenciamento de categorias e fornecedores.
- Entradas e saídas de estoque registradas em um histórico unificado de movimentações.
- Atualizações transacionais de estoque, prevenção de saldo negativo e proteção contra saídas concorrentes.
- Administração de usuários com perfis `ADMIN`, `MANAGER` e `OPERATOR`.
- Indicadores do dashboard, movimentações recentes, resumos de entradas/saídas e distribuição por categoria.
- Relatórios persistidos: visão geral do inventário, histórico de movimentações e snapshots de estoque baixo.
- Histórico de relatórios e exportação CSV a partir dos detalhes persistidos.
- Telas web de Dashboard, Inventário, Categorias, Movimentações, Fornecedores, Relatórios, Usuários e Configurações.

## Melhorias futuras

O StockFlow possui um roadmap documentado para orientar sua evolução. Entre as melhorias propostas estão inventário físico, pedidos de compra e recebimento, leitura de código de barras, múltiplos depósitos, alertas de reposição, gestão de custos, controle de lotes e validade, auditoria e análises avançadas.

Esses itens são **melhorias planejadas**, não uma descrição de funcionalidades já implementadas.

📄 **[Consulte o documento de Melhorias Futuras e Roadmap](docs/StockFlow_Melhorias_Futuras_PT-BR.pdf)**

## Tecnologias

| Camada | Tecnologia |
|---|---|
| Runtime | Node.js 24 |
| Linguagem | TypeScript 7 |
| Frontend | React 19, Vite 8 |
| API | Express 5 |
| Banco de dados | PostgreSQL 16 |
| ORM e migrações | Prisma 7 |
| Validação | Zod 4 |
| Testes backend | Vitest 5, Supertest |
| Ferramenta de carga | k6 |
| CI | GitHub Actions |
| Análise estática | SonarQube Cloud |

## Arquitetura e modelo de dados

O backend separa rotas, controllers, services, repositories, middlewares e tipos. O Prisma define o schema relacional e as migrações. O frontend separa componentes de layout, componentes de UI compartilhados, telas de funcionalidades e bibliotecas compartilhadas.

O banco possui oito modelos: `User`, `Session`, `Category`, `Product`, `StockMovement`, `Supplier`, `Report` e `ReportStockMovement`. Três enums definem perfis de usuário, tipos de movimentação e tipos de relatório. `StockMovement` representa entradas e saídas por meio de `ENTRY` e `EXIT`. Os relatórios persistem snapshots JSONB em `Report.details`; `ReportStockMovement` associa as movimentações incluídas nos relatórios de histórico.

### Regras de negócio e permissões principais

- O SKU do produto é único.
- Quantidades de movimentação devem ser inteiros positivos.
- `ENTRY` aumenta o saldo; `EXIT` diminui o saldo.
- Uma saída não pode exceder o saldo disponível.
- Atualização do saldo e criação da movimentação ocorrem na mesma transação.
- A manutenção de produtos, categorias e fornecedores exige `ADMIN` ou `MANAGER`.
- A administração de usuários é restrita a `ADMIN`.
- As rotas de relatórios exigem `ADMIN` ou `MANAGER`.
- Usuários autenticados podem operar os fluxos de estoque permitidos pela aplicação.

## Execução local

### Requisitos

- Node.js 24 e npm.
- PostgreSQL 16 ou versão compatível.

### Backend

```powershell
cd backend
npm ci
```

Crie `backend/.env` a partir de `.env.example`. Configure `DATABASE_URL` e `DIRECT_URL` para o mesmo banco local, além de `PORT` e `CORS_ORIGINS`. Não versione o `.env`. Depois execute:

```powershell
npx prisma generate
npx prisma migrate deploy
npm run dev
```

A API inicia, por padrão, em `http://localhost:3333`.

### Frontend

Em outro terminal:

```powershell
cd frontend
npm ci
npm run dev
```

O Vite inicia, por padrão, em `http://localhost:5173`. Para usar a aplicação completa, mantenha o backend e o PostgreSQL em execução.

## Verificações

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

O workflow do GitHub Actions executa migrações do backend, typecheck, build, testes automatizados, testes de sistema e análise SonarQube Cloud. O frontend possui job independente de typecheck, testes e build.

A execução verificada do commit `12473f9` foi concluída com sucesso:
- Backend: 288 testes unitários/de integração em 34 arquivos e 15 testes de sistema aprovados.
- Cobertura Vitest do backend: 95,14% statements, 87,47% branches, 97,39% functions e 95,56% lines.
- Frontend: 21 testes em 5 arquivos aprovados.
- SonarQube Cloud: Quality Gate aprovado; cobertura do código geral de 92,6%; duplicação de 0%; classificações A para Segurança, Confiabilidade e Manutenibilidade.

A cobertura Vitest e a cobertura exibida pelo SonarQube Cloud são métricas diferentes e não devem ser apresentadas como equivalentes.

## Testes de desempenho

Os scripts k6 estão em `backend/performance/` e usam exclusivamente o banco local isolado `stockflow_perf`. Consulte `backend/performance/README.md` antes de preparar dados, executar carga ou limpar registros.

Uma execução de `GET /products` foi medida com 100 produtos sintéticos e até 50 usuários virtuais: 104.805 requisições, 100% dos checks aprovados, 268,12 requisições/segundo, média de 60,38 ms, p95 de 174,56 ms e p99 de 230,65 ms. Foi uma execução de um único cenário; não representa uma avaliação completa de carga, estresse ou escalabilidade. Nunca execute esses scripts contra bancos de desenvolvimento, CI ou produção.

## Documentação

- `docs/requisitos.md`: requisitos funcionais e não funcionais e situação de implementação.
- `docs/test-plan/plano-de-testes.md`: estratégia de testes, critérios de aceitação e evidências de qualidade.
- `docs/banco-de-dados/dicionario-de-dados.md`: dicionário derivado do schema Prisma e das migrations.
- `docs/modelagem/`: diagramas de casos de uso, classes, sequência, processo e modelo relacional.
- `docs/security.md`: controles de autenticação, sessão e segurança HTTP.
- `backend/prisma/schema.prisma`: fonte de verdade do modelo relacional implementado.
