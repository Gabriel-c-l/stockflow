# Plano de Testes — StockFlow

[English](plano-de-testes.en.md) | [Português (Brasil)](plano-de-testes.md)

**Unidade curricular:** Garantia e Qualidade de Software (GQS) — UNISUL
**Projeto:** StockFlow — Sistema de Gestão de Estoque
**Versão de referência:** commit `12473f9` (`fix: provide direct database URL in CI`), validado no GitHub Actions em 30/11/2026.
**Data da última evidência automatizada:** 30/11/2026

## 1. Objetivo

Este plano define como verificar a qualidade do StockFlow, registrar defeitos,
medir cobertura, executar análise estática e produzir evidências reproduzíveis
para a A3. Os objetivos são:

- verificar requisitos funcionais e regras de negócio;
- validar a integração entre interface, API, Prisma e PostgreSQL;
- prevenir regressões durante a evolução do projeto;
- verificar integridade transacional e controle de acesso;
- automatizar typecheck, build, testes e análise estática no GitHub Actions;
- avaliar desempenho e usabilidade com evidências próprias, sem inferi-los a
  partir de testes funcionais.

### Contexto de “sistema legado”

O enunciado da A3 utiliza a expressão “sistema legado”. O StockFlow, porém, foi
criado como projeto acadêmico para a própria A3; não há histórico documentado
de operação em produção ou de manutenção de uma versão antiga. O plano trata a
implementação existente como uma base parcialmente construída que precisa ser
preservada e testada durante a evolução. A interpretação acadêmica do termo
deve ser confirmada com o professor, sem inventar histórico de produção.

## 2. Escopo dos testes

### 2.1 Dentro do escopo implementado

**Backend e banco de dados:**

- health check (`GET /health`);
- autenticação, logout, sessão atual e preferência de idioma;
- cadastro, listagem, consulta, edição e desativação de produtos;
- operações de categorias e fornecedores;
- gerenciamento de usuários e autorização por perfil;
- entrada e saída de estoque por `StockMovement`;
- consulta do histórico de movimentações;
- dashboard com totais, categorias e movimentações recentes;
- validação de entrada, tratamento de erros, CORS e headers de segurança;
- persistência PostgreSQL por Prisma, schema e migrations;
- integridade do estoque, incluindo saída concorrente e rejeição de saldo
  insuficiente.

**Frontend:**

- typecheck, build e testes unitários existentes;
- internacionalização `en`/`pt-BR`;
- comportamento visual de tema claro/escuro, validado manualmente pelo
  desenvolvedor;
- fluxos de login, dashboard, inventário, categorias, movimentações,
  fornecedores, usuários e configurações ainda precisam de testes de interface
  automatizados mais amplos.

**Qualidade e automação:**

- cobertura Vitest com limite configurado de 75% em statements, branches,
  functions e lines;
- GitHub Actions para validações do backend e frontend;
- SonarQube Cloud com importação de LCOV e bloqueio do job quando o Quality Gate
  reprova.

### 2.2 Fora do escopo implementado ou ainda pendente

- testes formais de usabilidade e execução de carga com k6 ainda não possuem relatório final;
- testes de carga, estresse e escalabilidade efetivamente executados;
- validação formal de usabilidade com participantes;
- testes end-to-end em navegador cobrindo todos os fluxos do frontend;
- análise SonarCloud do frontend no mesmo projeto: foi avaliada, mas a inclusão
  fica pendente até que exista uma estratégia e relatório de cobertura frontend
  adequados; o CI frontend é verificado em job independente;
- implantação e monitoramento de produção.

## 3. Contexto técnico e arquitetura

O StockFlow é uma aplicação web com frontend React/Vite, API Node.js/Express e
PostgreSQL gerenciado por Prisma. O backend utiliza camadas de routes,
controllers, services e repositories, além de middlewares e validação Zod. O
frontend separa componentes de layout/UI, funcionalidades e bibliotecas
compartilhadas.

Tecnologias principais:

- Node.js 24 e TypeScript;
- React 19 e Vite 8;
- Express 5;
- PostgreSQL 16 e Prisma 7;
- Zod 4;
- Vitest 5 e Supertest;
- k6 para os cenários de carga planejados;
- GitHub Actions para integração contínua;
- SonarQube Cloud para análise estática.

### 3.1 Modelo relacional

O schema Prisma possui oito modelos:

| Modelo | Responsabilidade |
|---|---|
| `User` | Identidade de usuário/funcionário, perfil, email, hash de senha, idioma e situação |
| `Session` | Sessão autenticada, hash do token, expiração e revogação |
| `Category` | Classificação de produtos |
| `Product` | Cadastro, preço, saldo, estoque mínimo, unidade e localização |
| `StockMovement` | Histórico unificado de entradas e saídas |
| `Supplier` | Cadastro de fornecedor e vínculo com movimentações |
| `Report` | Snapshot persistido do relatório gerado (`details JSONB`) |
| `ReportStockMovement` | Associação N:N entre relatórios de histórico e movimentações |

Entradas e saídas são diferenciadas por `StockMovementType` (`ENTRY`/`EXIT`),
não por tabelas separadas. `StockMovement` pode relacionar produto, fornecedor,
usuário responsável, custo unitário e destinatário.

### 3.2 Comparação com o tema da A3

| Elemento do tema | Implementação observada | Situação |
|---|---|---|
| Produtos | `Product` possui identificador, nome, categoria, preço, quantidade, SKU, descrição, estoque mínimo, unidade e localização | Implementado |
| Entradas | `StockMovement` com `type=ENTRY`, produto, quantidade, data, fornecedor e custo unitário opcional | Implementado |
| Saídas | `StockMovement` com `type=EXIT`, produto, quantidade, data e destinatário | Implementado |
| Funcionários | Representados por `User`, com nome, perfil/cargo, email/login e senha armazenada como hash | Implementado como usuário; confirmar com o professor se requer tabela `Employee` separada |
| Relatórios | `Report` persiste snapshots de inventário, histórico de movimentações e estoque baixo; `ReportStockMovement` associa os movimentos dos relatórios de histórico | Implementado |

Os relatórios são uma funcionalidade independente do dashboard. A interface permite gerar, listar, abrir e exportar CSV dos snapshots persistidos.

## 4. Estratégia de testes

### 4.1 Testes unitários

Testam services, repositories, controllers, validações e regras isoladas, com
mocks para dependências externas quando adequado. A suíte atual inclui testes
para `report.service`, `report.controller`, tipos de relatório e os demais
módulos. Na execução local de 30/11/2026, todos os 288 testes em 34 arquivos passaram.

### 4.2 Testes de integração

Utilizam Supertest e PostgreSQL real para validar rotas, controllers, services,
repositories, Prisma e persistência. Incluem autenticação, usuários, produtos,
categorias, fornecedores e movimentações.

### 4.3 Testes de sistema

Executam o servidor compilado como processo independente e realizam
requisições HTTP reais. A suíte atual valida health check, cadastro e consulta
de produto, entrada, saída, saldo, rejeição de saída insuficiente, histórico,
geração e persistência de relatório de inventário, histórico de movimentações
associado aos registros e saídas concorrentes. Os 15 testes de sistema passaram na execução local de 30/11/2026.

### 4.4 Testes frontend

O frontend possui cinco arquivos de testes Vitest: `cn`, `date-value`, `i18n`, `permissions` e `reports-utils`. Na execução local de 30/11/2026, os 21 testes passaram. O CI executa typecheck, testes e build em job próprio. Ainda é necessário ampliar os testes de componentes e fluxos críticos, preferencialmente com ambiente de DOM e testes de interação, antes de incorporar sua cobertura ao Quality Gate SonarCloud do backend.

### 4.5 Testes de regressão

Toda correção deve manter ou ampliar os testes que demonstram seu comportamento.
Após alterações, executar typecheck, build, testes unitários/integração e testes
de sistema do backend, além de typecheck, testes e build do frontend. O workflow
do GitHub Actions deve repetir essas verificações nos pushes e pull requests
para `main`.

### 4.6 Desempenho e escalabilidade

Os cenários configurados incluem `GET /products`, `GET /products/:id`, `POST /products`, `POST /stock-movements` (entrada e saída), `GET /reports`, `GET /reports/:id` e `POST /reports`. A execução de `GET /products` foi realizada no banco isolado `stockflow_perf`, com 100 produtos sintéticos e níveis de concorrência de 1, 5, 10, 25 e 50 VUs. A execução durou 6min30,9s e registrou 104.805 requisições, 104.775 checks aprovados (100%), throughput de 268,12 req/s, média de 60,38 ms, p50 de 31,93 ms, p95 de 174,56 ms, p99 de 230,65 ms e máximo de 815,95 ms. O resumo está salvo em `docs/test-plan/evidencias/get-products-execution-1-summary.json`. Foi realizada uma única execução desse cenário; os demais cenários e repetições ainda estão pendentes. Não há thresholds quantitativos de aprovação configurados, portanto os resultados descrevem a medição observada e não uma certificação de escalabilidade.

Antes da execução dos cenários restantes, definir com o professor ou registrar como hipótese técnica:

- número de produtos e movimentações em cada volume;
- níveis de VUs e duração de cada etapa;
- quantidade de repetições independentes;
- métricas a registrar: média, p50, p95, p99, requisições por segundo, taxa de
erros e timeouts;
- critérios de aceitação e limitações do ambiente de teste.

O cenário de duas saídas concorrentes comprova integridade para uma situação
específica, não throughput nem capacidade de escalabilidade.

### 4.7 Prototipação e usabilidade

O desenvolvedor confirmou que o protótipo Figma existe. O link do protótipo
deve ser inserido no repositório/documentação para rastreabilidade acadêmica.
Ainda não foi apresentado relatório de teste formal de usabilidade com
participantes; a conferência manual do desenvolvedor não substitui essa
evidência.

A avaliação deve propor tarefas representativas (cadastrar produto, consultar
estoque, registrar entrada, registrar saída e consultar histórico) e registrar
participantes sem dados sensíveis, sucesso/fracasso, tempo, erros, necessidade
de ajuda e comentários. Resultados devem ser documentados, não presumidos.

### 4.8 Segurança

A estratégia cobre autenticação por sessão, Argon2id, armazenamento do hash do
token, cookie HttpOnly, CSRF, CORS, autorização por perfil, rate limit de login,
validações e análise estática. CORS não deve ser descrito como mecanismo de
autenticação.

## 5. Ambiente e dados de teste

O backend requer Node.js 24, npm, PostgreSQL, `DATABASE_URL` e `DIRECT_URL`; ambos devem apontar para o banco de destino conforme a operação. O CI usa PostgreSQL 16 descartável. O processo padrão inclui `npm ci`, `npx prisma
generate`, `npx prisma migrate deploy`, typecheck, build e testes.

Dados de teste devem ser sintéticos. Os testes de integração/sistema criam e
removem seus próprios registros com identificadores/prefixos controlados. O
arquivo `.env` local e backups de banco não devem ser enviados ao repositório
nem anexados em pacotes de entrega. Os testes k6 devem usar exclusivamente o
banco local isolado `stockflow_perf`, nunca o banco de desenvolvimento ou
produção.

## 6. Ferramentas

| Ferramenta | Uso |
|---|---|
| Vitest | Testes unitários e integração, mocks e cobertura |
| Supertest | Requisições HTTP na suíte de integração |
| `fetch` do Node.js | Testes de sistema contra servidor real |
| Prisma | Acesso ao banco e migrations |
| PostgreSQL | Persistência e testes transacionais |
| k6 | Testes de carga planejados |
| GitHub Actions | CI para backend e frontend |
| SonarQube Cloud | Análise estática, cobertura importada, duplicação e Quality Gate |
| GitHub Issues | Registro e acompanhamento de defeitos e tarefas |

## 7. Responsabilidades e rastreabilidade dos testes

O StockFlow foi desenvolvido individualmente. Gabriel Corrêa Lopes foi responsável pelo desenvolvimento, testes, garantia da qualidade, integração contínua e documentação do projeto.

| Responsável | Funcionalidade/entrega | Arquivos de testes unitários relacionados |
|---|---|---|
| Gabriel Corrêa Lopes | Autenticação, sessões e segurança de acesso | [auth-security](../../backend/src/auth-security.unit.test.ts), [auth.controller](../../backend/src/auth.controller.unit.test.ts), [auth.middleware](../../backend/src/auth.middleware.unit.test.ts), [auth.service](../../backend/src/auth.service.unit.test.ts), [authorize](../../backend/src/authorize.unit.test.ts), [password-auth](../../backend/src/password-auth.unit.test.ts), [login-rate-limit](../../backend/src/login-rate-limit.unit.test.ts), [bootstrap-admin](../../backend/src/bootstrap-admin.unit.test.ts), [auth.repository](../../backend/src/repositories/auth.repository.unit.test.ts) |
| Gabriel Corrêa Lopes | Usuários e administração de contas | [user.controller](../../backend/src/user.controller.unit.test.ts), [user.service](../../backend/src/user.service.unit.test.ts), [user.model](../../backend/src/user.model.test.ts), [user.repository](../../backend/src/repositories/user.repository.unit.test.ts) |
| Gabriel Corrêa Lopes | Produtos, categorias e fornecedores | [product.controller](../../backend/src/product.controller.unit.test.ts), [product.service](../../backend/src/product.service.unit.test.ts), [category.controller](../../backend/src/category.controller.unit.test.ts), [category.service](../../backend/src/category.service.unit.test.ts), [supplier.controller](../../backend/src/supplier.controller.unit.test.ts), [supplier.repository](../../backend/src/supplier.repository.unit.test.ts), [supplier.service](../../backend/src/supplier.service.unit.test.ts), [supplier.types](../../backend/src/supplier.types.unit.test.ts) |
| Gabriel Corrêa Lopes | Dashboard e indicadores | [dashboard.service](../../backend/src/dashboard.service.unit.test.ts), [dashboard.controller](../../backend/src/controllers/dashboard.controller.unit.test.ts) |
| Gabriel Corrêa Lopes | Entradas, saídas, saldo e integridade do estoque | [stock-movement.service](../../backend/src/stock-movement.service.unit.test.ts) |
| Gabriel Corrêa Lopes | Relatórios persistidos e regras de acesso | [report.controller](../../backend/src/report.controller.unit.test.ts), [report.service](../../backend/src/report.service.unit.test.ts), [report.types](../../backend/src/report.types.unit.test.ts) |
| Gabriel Corrêa Lopes | Utilitários, permissões e internacionalização do frontend | [cn](../../frontend/tests/cn.test.ts), [date-value](../../frontend/tests/date-value.test.ts), [i18n](../../frontend/tests/i18n.test.ts), [permissions](../../frontend/tests/permissions.test.ts), [reports-utils](../../frontend/tests/reports-utils.test.ts) |

Os arquivos de integração e sistema complementam as referências unitárias: auth.integration.test.ts, categories.test.ts, products.test.ts, stock-movement.test.ts, user.routes.integration.test.ts, server.test.ts e system/stockflow.system.test.ts. Eles validam fluxos entre componentes e requisições reais, não devem ser classificados como testes unitários.

## 8. Evidências de execução disponíveis

Os resultados abaixo correspondem à validação da versão com Reports no GitHub Actions, execução #31, commit `12473f9`, em 30/11/2026:

| Suíte/verificação | Resultado informado |
|---|---:|
| Backend — testes unitários e integração | 288 testes em 34 arquivos, todos aprovados |
| Backend — testes de sistema | 15 testes, todos aprovados |
| Backend — typecheck e build | Aprovados |
| Backend — cobertura global Vitest | 95,14% statements; 87,47% branches; 97,39% functions; 95,56% lines |
| Frontend — testes | 21 testes em 5 arquivos, todos aprovados |
| Frontend — typecheck e build | Aprovados |
| k6 — GET /products | 104.805 requisições; 104.775 checks aprovados (100%); 268,12 req/s; média 60,38 ms; p50 31,93 ms; p95 174,56 ms; p99 230,65 ms; máximo 815,95 ms |

No total, foram aprovados 324 testes nas suítes backend, sistema e frontend. O cenário k6 foi executado uma vez, com 100 produtos sintéticos, 50 VUs no máximo e duração de 6min30,9s. Esse resultado não representa três repetições nem comprova escalabilidade geral.

O desenvolvedor informou a verificação manual dos fluxos principais de Reports, dos filtros e da interface em inglês. A opção Relatórios não aparece para a conta `OPERATOR`; a API também restringe as rotas aos perfis `ADMIN` e `MANAGER`. Na execução #31, os jobs backend e frontend passaram e o SonarCloud aprovou o Quality Gate.

### 8.1 SonarQube Cloud — evidência do commit `408edc6`

A análise histórica do commit `408edc6` falhou no Quality Gate por duas condições de
código novo. Esse registro explica a evolução, não representa o estado atual:

| Condição | Resultado da análise | Limite exigido | Situação |
|---|---:|---:|---|
| Cobertura de código novo | 71,71% | pelo menos 80% | Reprovada |
| Linhas duplicadas de código novo | 4,27% | no máximo 3% | Reprovada |

O painel indicava zero novos issues e zero accepted issues. O log do workflow
mostra que o scanner enviou o relatório, aguardou o processamento e encerrou
com `QUALITY GATE STATUS: FAILED` e exit code 3. Isso comprova que o bloqueio do
Quality Gate está conectado ao job do CI e que uma reprovação faz o workflow
falhar.

A nova configuração local do scanner:

- utiliza a detecção automática de arquivos de teste do SonarCloud;
- mantém os scripts `performance/**` na análise estática, mas os exclui somente
do denominador de cobertura porque a cobertura LCOV é produzida pelo Vitest
para `src/`;
- exclui o Prisma gerado e as migrations PostgreSQL da análise de fontes;
- exclui scripts operacionais, utilitários de teste e declarações de tipos da
métrica de cobertura quando não representam código de aplicação medido pelo
Vitest;
- importa o relatório LCOV gerado pelo Vitest.

A classificação das pastas `performance/` como testes é coerente com sua função:
são cenários k6 e scripts de preparação/limpeza, não código executado no fluxo
normal da aplicação. A duplicação dentro desses cenários deve ser reduzida por
helpers compartilhados, não por exclusão arbitrária de código de produção.

O frontend ganhou um job CI independente de typecheck, testes e build. Sua
inclusão na análise Sonar do mesmo Quality Gate foi adiada até que tenha
instrumentação LCOV e cobertura de interface adequada; não se deve apresentar
a cobertura do backend como cobertura de todo o projeto.

**Status da versão entregue:** na execução #31, commit `12473f9`, o log registrou `QUALITY GATE STATUS: PASSED`. O painel do SonarCloud para `main` apresentou cobertura geral de 92,6%, duplicação de 0,0% e ratings A para Segurança, Confiabilidade e Manutenibilidade. Os detalhes estão consolidados na seção 8.2.

### 8.2 Relatórios e métricas de qualidade

Esta consolidação distingue os resultados automatizados locais das métricas de análise estática do SonarQube Cloud. A tabela de responsabilidades acima relaciona funcionalidades e arquivos de testes unitários; as evidências da seção 8 registram os resultados executados.

| Dimensão | Evidência disponível | Situação da versão `12473f9` |
|---|---|---|
| Funcionalidades e testes | 288 testes backend em 34 arquivos, 15 testes de sistema e 21 testes frontend em 5 arquivos; total de 324 testes aprovados | Aprovado na execução CI #31 |
| Cobertura Vitest do backend | 95,14% statements; 87,47% branches; 97,39% functions; 95,56% lines | Acima do mínimo de 75% |
| Typecheck e build | Backend e frontend aprovados | Aprovados no CI #31 |
| Segurança | Security Rating A; 0 Security Issues; 0 Security Hotspots | Aprovado no painel SonarCloud |
| Confiabilidade | Reliability Rating A; 0 Reliability Issues | Aprovado no painel SonarCloud |
| Manutenibilidade | Maintainability Rating A; 0 Maintainability Issues | Aprovado no painel SonarCloud |
| Duplicação | 0,0% de densidade; 0 linhas, 0 blocos e 0 arquivos duplicados | Aprovado no painel SonarCloud |
| Complexidade | Cyclomatic Complexity 624; Cognitive Complexity 381 | Valores gerais apresentados pelo SonarCloud |
| Cobertura SonarCloud | 92,6% no código geral (`Overall code`) | Métrica distinta da cobertura Vitest |
| Quality Gate | Execução #31: `QUALITY GATE STATUS: PASSED`; execução histórica #26: `FAILED` | Aprovado na versão atual |

A análise histórica identificou como causas de reprovação a cobertura de código novo abaixo do limite e a duplicação acima do limite. Foram ajustadas a classificação de fontes e testes, a importação do LCOV e a configuração do scanner. A execução #31 confirma que a versão atual passou pelo Quality Gate.

Os indicadores registrados nesta seção foram transcritos do painel SonarCloud da branch `main` em 30/11/2026. Complexidade ciclomática e cognitiva são somatórios, não contagens de defeitos. A cobertura geral do SonarCloud não deve ser confundida com a cobertura Vitest do backend.

## 9. Critérios de aceitação

Para a parte de qualidade de software, verificar:

- cobertura mínima de 75% em statements, branches, functions e lines na suíte
  configurada do backend;
- Quality Gate do SonarCloud aprovado, com evidência da execução final;
- análise e tratamento dos issues de segurança, confiabilidade e
  manutenibilidade apresentados pelo Sonar;
- typecheck, build, testes unitários/integração e testes de sistema aprovados;
- CI reproduzível no GitHub Actions, incluindo o job frontend;
- relatório de testes com resultados, limitações, defeitos encontrados e
  evidências.

A cobertura Vitest (gerada por execução de testes) e a cobertura de código novo
SonarCloud são métricas distintas e devem ser registradas separadamente.

## 10. Gestão de defeitos

1. Registrar a falha, ambiente, passos para reprodução e evidência.
2. Abrir ou atualizar GitHub Issue com comportamento esperado e observado.
3. Priorizar pelo impacto em segurança, integridade, confiabilidade e uso.
4. Corrigir sem remover o teste que revelou o problema.
5. Reexecutar os testes afetados, regressão, typecheck e build.
6. Fechar a Issue somente após validação e vincular commit/PR quando aplicável.

## 11. Cronograma e entregáveis

O CI e o Quality Gate da versão `12473f9` estão aprovados. Permanecem como melhorias técnicas adicionais a execução dos demais cenários k6 e repetições planejadas, a avaliação formal de usabilidade com participantes e a ampliação dos testes automatizados de interface. O relatório escrito e os slides de GQS foram preparados; a postagem individual no Ulife e o fechamento administrativo das Issues devem ser concluídos.

Conforme a atualização mais recente do prazo informada pelo estudante a partir do Ulife:

- **30/11/2026, até 23h59:** postagem individual do trabalho de GQS no Ulife;
- **02/12/2026:** apresentação da A3 de Garantia e Qualidade de Software.

A apresentação de Banco de Dados é uma atividade separada e foi informada para 30/11/2026.

## 12. Controle de versão

Repositório: [Gabriel-c-l/stockflow](https://github.com/Gabriel-c-l/stockflow).
Branch principal: `main`.

A estrutura relevante inclui `backend/src`, `backend/prisma`,
`backend/performance`, `frontend/src`, `frontend/tests`, `docs/modelagem`,
`docs/requisitos.md` e `.github/workflows/ci.yml`. As convenções de commit
observadas incluem `feat:`, `test:`, `fix:`, `security:` e `ci:`.
