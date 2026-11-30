# Requisitos do StockFlow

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
| RNF05 | Manutenibilidade | Camadas, typecheck, build, testes, Sonar e CI | Quality Gate aprovado na análise registrada antes da integração de Reports; nova análise após o módulo deve ser guardada |
| RNF06 | Usabilidade | Tarefas realizadas por usuários e resultados registrados | Verificação exploratória manual do desenvolvedor; teste formal com participantes e relatório ainda pendentes |
| RNF07 | Internacionalização | Interface em inglês e português brasileiro | Implementado; desenvolvedor confirmou verificação manual do módulo Reports nos dois idiomas |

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

| Verificação | Resultado informado |
|---|---:|
| Backend — testes unitários/integração | 288/288 aprovados em 34 arquivos |
| Backend — testes de sistema | 15/15 aprovados |
| Backend — statements | 95,14% |
| Backend — branches | 87,08% |
| Backend — functions | 97,39% |
| Backend — lines | 95,56% |
| Backend — typecheck/build | Aprovados |
| Frontend — testes | 21/21 aprovados em 5 arquivos |
| Frontend — typecheck/build | Aprovados |
| k6 — GET /products | 104.805 requisições; 100% dos checks aprovados; 268,12 req/s; média 60,38 ms; p50 31,93 ms; p95 174,56 ms; p99 230,65 ms; máximo 815,95 ms |
| Reports — validação manual | Desenvolvedor testou os fluxos principais e a interface em inglês; o perfil `OPERATOR` não exibe a opção Relatórios |

O cenário k6 foi executado uma vez, com 100 produtos sintéticos, 50 VUs no máximo e duração de 6min30,9s. Os resultados não representam três repetições nem comprovam escalabilidade geral.

A cobertura Vitest é cobertura global do conjunto instrumentado. A cobertura de código novo exibida pelo SonarCloud é uma métrica distinta. A captura anterior de Sonar mostrou Quality Gate aprovado, 92,84% de cobertura de código novo e 0,0% de duplicação; é necessário executar nova análise depois que o módulo Reports e estes diagramas/documentos forem enviados ao GitHub.

## 9. Pendências não funcionais e acadêmicas

- Executar os demais cenários k6 e as repetições planejadas; GET /products já foi executado e possui evidência salva.
- Conduzir teste formal de usabilidade com participantes e registrar tarefas, sucesso, dificuldades e feedback.
- Ampliar testes automatizados de interface para os fluxos do frontend; os 21 testes atuais cobrem utilitários e internacionalização, não todas as páginas.
- Conferir se o professor exige uma tabela `Employee` distinta de `User`.
- Revisar os diagramas e o dicionário quando houver alteração do schema.
- Preparar relatório escrito e apresentações somente após fechar funcionalidades e resultados de teste.
