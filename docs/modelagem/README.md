# Modelagem do StockFlow

[English](README.en.md) | [Português (Brasil)](README.md)

Este diretório contém as visões UML, o modelo relacional e o processo de negócio do StockFlow. Os artefatos foram revisados após a implementação do módulo de relatórios e conferidos com `backend/prisma/schema.prisma`, migrations, rotas e controles de acesso.

## Diagramas

| Arquivo | Notação | Finalidade |
|---|---|---|
| [casos-de-uso.puml](casos-de-uso.puml) | UML Use Case | Mostra as funcionalidades e os perfis ADMIN, MANAGER e OPERATOR, incluindo geração/consulta/exportação de relatórios por ADMIN e MANAGER |
| [classes.puml](classes.puml) | UML Class | Representa os oito modelos persistidos, enums e associações |
| [modelo-relacional.puml](modelo-relacional.puml) | ER/relacional em PlantUML | Fonte editável com oito tabelas, chaves e cardinalidades do PostgreSQL |
| [modelo-relacional.png](modelo-relacional.png) | Exportação PNG | Visualização pronta para consulta e inclusão no trabalho escrito |
| [sequencia-saida-estoque.puml](sequencia-saida-estoque.puml) | UML Sequence | Mostra transação, saída condicional e rejeição HTTP 409 |
| [sequencia-geracao-relatorio.puml](sequencia-geracao-relatorio.puml) | UML Sequence | Mostra autorização, consulta, snapshot, persistência, vínculos e exportação CSV |
| [processo-gestao-estoque.puml](processo-gestao-estoque.puml) | UML Activity (PlantUML) | Complementa o fluxo de cadastro, entrada e saída; não é BPMN formal |
| [processo-gestao-estoque.bpmn](processo-gestao-estoque.bpmn) | BPMN 2.0 XML | Modelo formal do processo com cadastro, movimentação e geração de relatórios |

## Modelo persistido

O schema possui oito modelos: `User`, `Session`, `Category`, `Product`, `StockMovement`, `Supplier`, `Report` e `ReportStockMovement`. Três enums são persistidos: `UserRole`, `StockMovementType` e `ReportType`.

Entradas e saídas compartilham `StockMovement`, diferenciadas por `StockMovementType`. O módulo de relatórios persiste snapshots em `Report.details` (`JSONB`). Para relatórios `MOVEMENT_HISTORY`, as movimentações incluídas são associadas por `ReportStockMovement`, cuja chave primária é composta (`reportId`, `movementId`). Relatórios de inventário e estoque baixo são snapshots de produtos e não criam vínculos nessa tabela associativa.

O dicionário completo fica em [../banco-de-dados/dicionario-de-dados.md](../banco-de-dados/dicionario-de-dados.md).

## Regras de acesso representadas

- `ADMIN` e `MANAGER` podem gerar, consultar e listar relatórios. A rota `/reports` usa `authorize("ADMIN", "MANAGER")`.
- `OPERATOR` não recebe a opção Relatórios na interface e não tem autorização para chamar as rotas.
- Somente `ADMIN` administra usuários.
- `ADMIN` e `MANAGER` mantêm produtos, categorias e fornecedores.
- Os perfis autenticados podem operar os fluxos de estoque permitidos.

## Limites de interpretação

- O diagrama de classes e o ER mostram modelos persistidos, não controllers ou DTOs.
- `Report.details` é um snapshot JSONB; CSV é gerado no frontend a partir dos detalhes carregados, não é uma tabela ou arquivo persistido no banco.
- `ReportStockMovement` associa movimentações incluídas em relatórios de histórico. Não se associa cada relatório de inventário a todas as movimentações do sistema.
- O `.puml` de processo é um diagrama UML de atividades com raias. O arquivo `.bpmn` é o modelo BPMN 2.0 formal; os dois não são a mesma notação.
- O modelo BPMN documenta os caminhos esperados do processo e não substitui os testes automatizados.

## Visualização

Abra arquivos `.puml` na extensão PlantUML do VS Code ou em um renderizador PlantUML. Abra `processo-gestao-estoque.bpmn` em um modelador compatível com BPMN 2.0, por exemplo bpmn.io ou Camunda Modeler. Atualize estes artefatos sempre que schema, migrations, permissões ou fluxos forem alterados.
