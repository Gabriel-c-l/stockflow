# Requisitos do StockFlow

[English](requisitos.en.md) | [Português (Brasil)](requisitos.md)

## 1. Visão geral e problema

O StockFlow é um sistema web de gestão de estoque desenvolvido para as A3 das unidades curriculares de Garantia e Qualidade de Software e Banco de Dados da UNISUL. Possui frontend React/TypeScript, API Node.js/Express e banco relacional PostgreSQL gerenciado por Prisma.

O sistema centraliza produtos, fornecedores, entradas, saídas, saldos, usuários e relatórios. Suas regras procuram evitar registros inconsistentes, impedir saldo negativo e preservar o histórico de movimentações e dos relatórios gerados.

## 2. Usuários e atores

| Ator | Responsabilidades | Permissões implementadas |
|---|---|---|
| Administrador (`ADMIN`) | Administração do sistema e acompanhamento do estoque | Administra usuários; mantém produtos, categorias e fornecedores; acessa e gera relatórios |
| Gestor (`MANAGER`) | Manutenção dos cadastros e análise do estoque | Mantém produtos, categorias e fornecedores; acessa e gera relatórios |
| Operador (`OPERATOR`) | Operações de estoque e consulta operacional | Consulta inventário e registra entradas/saídas permitidas; não recebe a opção Relatórios e não é autorizado pela API de relatórios |

Os perfis são definidos pelo enum `UserRole`. A interface oculta a área de relatórios para `OPERATOR`; a API também protege `/reports` com `authorize("ADMIN", "MANAGER")`, de modo que a regra não depende apenas da navegação do frontend.

## 3. Requisitos funcionais

| ID | Requisito | Descrição | Situação | Critério de aceitação resumido |
|---|---|---|---|---|
| RF01 | Produtos | Cadastrar, consultar, editar e desativar produtos | Implementado | SKU único; validação e persistência; saldo alterado por movimentações |
| RF02 | Categorias | Cadastrar, consultar, editar e desativar categorias | Implementado | Nome único e autorização por perfil |
| RF03 | Fornecedores | Cadastrar, consultar, editar e desativar fornecedores | Implementado | Dados validados; `taxId`, quando informado, é único |
| RF04 | Entradas | Registrar produto, quantidade, data, fornecedor e custo opcional | Implementado em `StockMovement` (`ENTRY`) | Movimento e aumento do saldo na mesma transação |
| RF05 | Saídas | Registrar produto, quantidade, data e destinatário | Implementado em `StockMovement` (`EXIT`) | Movimento e redução do saldo; estoque insuficiente retorna HTTP 409 |
| RF06 | Histórico de movimentações | Consultar movimentações e histórico por produto | Implementado | API retorna movimentações com produto e dados relacionados |
| RF07 | Funcionários/usuários | Cadastrar e gerenciar nome, perfil, email e credenciais | Implementado por `User` | Hash Argon2id; gestão exclusiva do perfil ADMIN |
| RF08 | Autenticação | Login, logout, sessão atual e revogação | Implementado | Sessão persistida; token em hash; cookie HttpOnly |
| RF09 | Preferência de idioma | Manter idioma do usuário | Implementado | `en` e `pt-BR` persistidos e recuperados na sessão |
| RF10 | Dashboard | Indicadores de estoque, movimentações e categorias | Implementado | API autenticada retorna os agregados da interface |
| RF11 | Relatório de inventário | Gerar snapshot da posição atual do estoque | Implementado | Salva produtos ativos, saldo, mínimo, preço, categoria e resumo em `Report.details` |
| RF12 | Relatório de movimentações | Gerar histórico com filtros de período, produto e tipo | Implementado | Salva resumo e até 1.000 registros; vincula movimentos por `ReportStockMovement`; indica truncamento |
| RF13 | Relatório de estoque baixo | Listar produtos abaixo do mínimo e sem estoque | Implementado | Separa produtos baixos e zerados e persiste snapshot |
| RF14 | Histórico e exportação de relatórios | Consultar relatórios salvos e exportar CSV | Implementado | Lista relatórios recentes, abre detalhes salvos e exporta o snapshot em CSV |

### 3.1 Observações de modelagem

**Funcionários e usuários:** a entidade `User` representa as pessoas que acessam o sistema, incluindo nome, email, hash de senha, perfil, idioma e situação. Não existe entidade `Employee` separada. Confirmar com o professor apenas se a exigência acadêmica interpreta “Funcionários” como uma tabela independente.

**Entradas e saídas:** são armazenadas em `StockMovement`, diferenciadas por `StockMovementType` (`ENTRY` e `EXIT`). Essa decisão evita duplicar atributos e mantém um histórico único.

**Relatórios:** cada geração cria um registro `Report` e grava o conteúdo do relatório em `details JSONB`. Os relatórios de histórico relacionam as movimentações incluídas através de `ReportStockMovement`. O CSV é gerado no frontend a partir do snapshot carregado.

## 4. Requisitos não funcionais

| ID | Objetivo | Verificação | Situação atual |
|---|---|---|---|
| RNF01 | Segurança | Argon2id, hash de token, cookie HttpOnly, CSRF, CORS e autorização por perfil | Implementado; revisão final de segurança continua recomendada |
| RNF02 | Desempenho | Medir tempo médio, p50/p95/p99, throughput e erros sob carga | Um cenário GET /products foi executado; demais cenários e repetições pendentes |
| RNF03 | Escalabilidade | Avaliar volumes e níveis de concorrência distintos | Não medido; teste de saídas simultâneas verifica integridade, não capacidade de carga |
| RNF04 | Confiabilidade e integridade | Transações, saldo não negativo, histórico consistente e concorrência | Implementado e coberto por testes |
| RNF05 | Manutenibilidade | Camadas, typecheck, build, testes, Sonar e CI | Quality Gate aprovado na execução #31 (commit `12473f9`); ratings Sonar de manutenibilidade A e zero issues |
| RNF06 | Usabilidade | Tarefas realizadas por usuários e resultados registrados | Verificação exploratória manual do desenvolvedor; teste formal com participantes e relatório ainda pendentes |
| RNF07 | Internacionalização | Interface em inglês e português brasileiro | Implementado; preferência `en`/`pt-BR` persistida por usuário e verificação manual informada pelo desenvolvedor |

## 5. Regras de negócio

| ID | Regra |
|---|---|
| RN01 | SKU de produto é obrigatório e único |
| RN02 | Nome de produto e categoria são obrigatórios |
| RN03 | Preços e custos não podem ser negativos; quantidade de movimentação deve ser positiva |
| RN04 | O saldo não é alterado diretamente pelo formulário do produto; usa movimentação |
| RN05 | Movimentações aceitam `ENTRY` ou `EXIT` |
| RN06 | `ENTRY` aumenta o saldo e `EXIT` diminui o saldo |
| RN07 | Uma saída não pode deixar o estoque negativo |
| RN08 | Atualização do saldo e registro da movimentação pertencem à mesma transação |
| RN09 | O histórico de movimentações é preservado |
| RN10 | Produtos, categorias e fornecedores são desativados logicamente quando aplicável |
| RN11 | Somente `ADMIN` administra usuários |
| RN12 | Somente `ADMIN` ou `MANAGER` mantêm produtos, categorias e fornecedores |
| RN13 | Somente `ADMIN` e `MANAGER` podem gerar e consultar relatórios |
| RN14 | Todo relatório gerado é persistido como snapshot em `Report.details` |
| RN15 | O relatório de movimentações armazena filtros, resumo e até 1.000 registros detalhados; informa se a lista foi truncada |

## 6. Visão relacional

O banco possui oito modelos: `User`, `Session`, `Category`, `Product`, `StockMovement`, `Supplier`, `Report` e `ReportStockMovement`.

| Modelo | Responsabilidade |
|---|---|
| `User` | Usuários/funcionários, hash de credencial, perfil e idioma |
| `Session` | Sessões autenticadas, expiração e revogação |
| `Category` | Classificação de produtos |
| `Product` | Produtos, preço, saldo, estoque mínimo, unidade e localização |
| `StockMovement` | Histórico unificado de entradas e saídas |
| `Supplier` | Fornecedores |
| `Report` | Tipo, data, usuário gerador e snapshot JSONB |
| `ReportStockMovement` | Associação N:N entre relatórios de histórico e movimentações |

As relações detalhadas, campos, índices e constraints constam no [Dicionário de Dados](banco-de-dados/dicionario-de-dados.md) e nos diagramas em `docs/modelagem/`.

## 7. Tecnologias e arquitetura

- Frontend: React, TypeScript e Vite.
- Backend: Node.js, Express e TypeScript.
- Validação de payloads: Zod.
- Persistência: PostgreSQL e Prisma.
- Testes: Vitest; Supertest e requisições HTTP para integração/sistema.
- Qualidade: GitHub Actions e SonarQube Cloud.
- Desempenho: k6 (um cenário GET /products executado; demais cenários pendentes).

O backend segue camadas de rotas, controllers, services e repositories. O frontend organiza layout, componentes, funcionalidades e bibliotecas compartilhadas.

## 8. Evidências de validação registradas em 30/11/2026

### 8.1 Execução local/CI

| Verificação | Resultado |
|---|---:|
| Backend — testes unitários e integração | 288/288 aprovados em 34 arquivos |
| Backend — testes de sistema | 15/15 aprovados em 1 arquivo |
| Backend — statements (Vitest) | 95,14% |
| Backend — branches (Vitest) | 87,47% |
| Backend — functions (Vitest) | 97,39% |
| Backend — lines (Vitest) | 95,56% |
| Backend — typecheck/build | Aprovados |
| Frontend — testes | 21/21 aprovados em 5 arquivos |
| Frontend — typecheck/build | Aprovados |
| GitHub Actions | Execução #31 aprovada no commit `12473f9` |
| SonarCloud Quality Gate | `PASSED` na execução #31 |

A execução #31 do GitHub Actions concluiu com sucesso os jobs `backend` e `frontend`. O backend executou migrations, typecheck, build, testes com cobertura, testes de sistema e análise SonarCloud. O frontend executou typecheck, testes e build.

### 8.2 SonarQube Cloud — métricas da branch `main`

A captura do SonarCloud consultada em 30/11/2026 apresenta os seguintes valores para o código geral (`Overall code`):

| Dimensão | Indicador | Resultado |
|---|---|---:|
| Cobertura | Coverage | 92,6% |
| Duplicação | Duplicated lines density | 0,0% |
| Duplicação | Duplicated lines | 0 |
| Duplicação | Duplicated blocks | 0 |
| Duplicação | Duplicated files | 0 |
| Segurança | Security Rating | A |
| Segurança | Security Issues | 0 |
| Segurança | Security Hotspots | 0 |
| Confiabilidade | Reliability Rating | A |
| Confiabilidade | Reliability Issues | 0 |
| Manutenibilidade | Maintainability Rating | A |
| Manutenibilidade | Maintainability Issues | 0 |
| Complexidade | Cyclomatic Complexity | 624 |
| Complexidade | Cognitive Complexity | 381 |
| Quality Gate | Resultado da execução #31 | `PASSED` |

Os valores de complexidade são somatórios apresentados pelo SonarCloud para os arquivos analisados; não representam, por si só, defeitos ou violações. A classificação A e a quantidade zero de issues devem ser interpretadas conforme a dimensão correspondente.

A cobertura Vitest do backend e a cobertura de 92,6% do SonarCloud são medições distintas. A primeira é produzida pela suíte instrumentada do Vitest; a segunda é exibida pelo SonarCloud para o código geral analisado. Os percentuais não devem ser comparados como se tivessem o mesmo denominador.

### 8.3 Evolução do Quality Gate

A execução histórica #26, commit `408edc6`, foi reprovada pelo SonarCloud. O log registrou `QUALITY GATE STATUS: FAILED`; as condições que motivaram a reprovação foram 71,71% de cobertura de código novo (limite mínimo de 80%) e 4,27% de duplicação de código novo (limite máximo de 3%).

Após ajustes na configuração da análise, importação de LCOV e classificação dos arquivos, a execução #31, commit `12473f9`, registrou `QUALITY GATE STATUS: PASSED`. O workflow utiliza `sonar.qualitygate.wait=true`, aguarda o resultado e falha quando o Quality Gate é reprovado. Assim, a evidência inclui uma execução reprovada e outra aprovada.

### 8.4 Teste de desempenho — k6

| Indicador | `GET /products` |
|---|---:|
| Requisições | 104.805 |
| Checks aprovados | 104.775 (100%) |
| Throughput | 268,12 req/s |
| Média | 60,38 ms |
| p50 | 31,93 ms |
| p95 | 174,56 ms |
| p99 | 230,65 ms |
| Máximo | 815,95 ms |

O cenário foi executado uma vez, com 100 produtos sintéticos, até 50 VUs e duração de 6min30,9s. O resumo está em `docs/test-plan/evidencias/get-products-execution-1-summary.json`. Não foram executadas três repetições nem os demais cenários; portanto, o resultado não comprova escalabilidade geral nem atende a uma bateria completa de desempenho.

### 8.5 Validação manual de Reports

O desenvolvedor informou ter verificado os principais fluxos e filtros do módulo Reports, além da interface em inglês. A opção Relatórios não aparece para o perfil `OPERATOR`, e a API restringe as rotas de relatórios a `ADMIN` e `MANAGER`. A validação manual não substitui testes automatizados de interface ou avaliação formal de usabilidade.

## 9. Pendências não funcionais e acadêmicas

- Executar os demais cenários k6 e as repetições planejadas, caso haja tempo e necessidade de avaliação adicional.
- Conduzir teste formal de usabilidade com participantes e registrar tarefas, sucesso, dificuldades e feedback.
- Ampliar testes automatizados de interface para os fluxos do frontend; os 21 testes atuais cobrem utilitários e internacionalização, não todas as páginas.
- Confirmar com o professor se a interpretação acadêmica de “Funcionários” exige uma tabela `Employee` distinta de `User`; o modelo implementado utiliza `User`.
- Revisar os diagramas e o dicionário quando houver alteração do schema.
- Concluir a postagem individual dos PDFs e do pacote solicitado no Ulife, conforme o prazo atualizado informado pelo professor.
