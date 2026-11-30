# Dicionário de Dados — StockFlow

[English](dicionario-de-dados.en.md) | [Português (Brasil)](dicionario-de-dados.md)

**Fonte de verdade:** `backend/prisma/schema.prisma` e migrations em `backend/prisma/migrations/`.

**SGBD:** PostgreSQL. **Schema:** `public`. **Tipos temporais:** `TIMESTAMP(3)`. **Identificadores:** `UUID`.

Este dicionário descreve os oito modelos persistidos após a inclusão do módulo de relatórios. `Json` do Prisma é armazenado como `JSONB` no PostgreSQL. Os campos opcionais admitem `NULL`; os demais são `NOT NULL`, salvo indicação em contrário.

## 1. Visão geral

| Tabela/modelo | Finalidade | Chave primária |
|---|---|---|
| `User` | Usuários/funcionários, credenciais, perfil e idioma | `id` |
| `Session` | Sessões autenticadas, expiração e revogação | `id` |
| `Category` | Classificação dos produtos | `id` |
| `Product` | Cadastro do produto e saldo atual | `id` |
| `StockMovement` | Histórico unificado de entradas e saídas | `id` |
| `Supplier` | Dados dos fornecedores | `id` |
| `Report` | Snapshot persistido de um relatório gerado | `id` |
| `ReportStockMovement` | Tabela associativa entre relatórios e movimentações | (`reportId`, `movementId`) |

## 2. Dicionário por tabela

### 2.1 `User` — usuários/funcionários

Armazena pessoas que acessam o sistema. A senha não é armazenada em texto puro: `passwordHash` contém o hash Argon2id gerado pela aplicação.

| Campo | Tipo PostgreSQL | Nulo? | Default | Chave/regra/descrição |
|---|---|---:|---|---|
| `id` | `UUID` | Não | Gerado pelo Prisma | PK |
| `name` | `TEXT` | Não | — | Nome da pessoa |
| `email` | `TEXT` | Não | — | UNIQUE; email de acesso |
| `passwordHash` | `TEXT` | Não | — | Hash Argon2id |
| `role` | `UserRole` | Não | `OPERATOR` | `ADMIN`, `MANAGER` ou `OPERATOR` |
| `language` | `VARCHAR(5)` | Não | `en` | Preferência `en` ou `pt-BR` |
| `isActive` | `BOOLEAN` | Não | `true` | Situação do usuário |
| `createdAt` | `TIMESTAMP(3)` | Não | `CURRENT_TIMESTAMP` | Criação |
| `updatedAt` | `TIMESTAMP(3)` | Não | Gerenciado pelo Prisma | Última atualização (`@updatedAt`) |

### 2.2 `Session` — sessões

Armazena sessões associadas a usuários. O token original não é persistido; somente seu hash.

| Campo | Tipo PostgreSQL | Nulo? | Default | Chave/regra/descrição |
|---|---|---:|---|---|
| `id` | `UUID` | Não | Gerado pelo Prisma | PK |
| `userId` | `UUID` | Não | — | FK → `User.id` |
| `tokenHash` | `TEXT` | Não | — | UNIQUE; hash do token |
| `expiresAt` | `TIMESTAMP(3)` | Não | — | Expiração |
| `revokedAt` | `TIMESTAMP(3)` | Sim | `NULL` | Momento de revogação |
| `createdAt` | `TIMESTAMP(3)` | Não | `CURRENT_TIMESTAMP` | Criação |

### 2.3 `Category` — categorias

Classifica produtos. A desativação é lógica para preservar referências históricas.

| Campo | Tipo PostgreSQL | Nulo? | Default | Chave/regra/descrição |
|---|---|---:|---|---|
| `id` | `UUID` | Não | Gerado pelo Prisma | PK |
| `name` | `TEXT` | Não | — | UNIQUE; nome da categoria |
| `description` | `TEXT` | Sim | `NULL` | Descrição opcional |
| `isActive` | `BOOLEAN` | Não | `true` | Situação da categoria |
| `createdAt` | `TIMESTAMP(3)` | Não | `CURRENT_TIMESTAMP` | Criação |
| `updatedAt` | `TIMESTAMP(3)` | Não | Gerenciado pelo Prisma | Última atualização |

### 2.4 `Product` — produtos

Mantém identificação, classificação, preço e saldo atual. Alterações de saldo ocorrem por movimentações.

| Campo | Tipo PostgreSQL | Nulo? | Default | Chave/regra/descrição |
|---|---|---:|---|---|
| `id` | `UUID` | Não | Gerado pelo Prisma | PK |
| `sku` | `TEXT` | Não | — | UNIQUE; código do produto |
| `name` | `TEXT` | Não | — | Nome |
| `description` | `TEXT` | Sim | `NULL` | Descrição |
| `price` | `DECIMAL(12,2)` | Não | `0` | Preço; CHECK `price >= 0` |
| `quantity` | `INTEGER` | Não | `0` | Saldo atual |
| `minStock` | `INTEGER` | Não | `0` | Limite mínimo |
| `isActive` | `BOOLEAN` | Não | `true` | Situação |
| `createdAt` | `TIMESTAMP(3)` | Não | `CURRENT_TIMESTAMP` | Criação |
| `updatedAt` | `TIMESTAMP(3)` | Não | Gerenciado pelo Prisma | Última atualização |
| `categoryId` | `UUID` | Sim | `NULL` | FK → `Category.id` |
| `unit` | `TEXT` | Não | `UN` | Unidade de medida |
| `location` | `TEXT` | Sim | `NULL` | Localização física |

### 2.5 `StockMovement` — movimentações de estoque

Registra entradas e saídas na mesma tabela. `type` identifica a operação. Saldo e histórico são atualizados na mesma transação.

| Campo | Tipo PostgreSQL | Nulo? | Default | Chave/regra/descrição |
|---|---|---:|---|---|
| `id` | `UUID` | Não | Gerado pelo Prisma | PK |
| `productId` | `UUID` | Não | — | FK → `Product.id` |
| `performedById` | `UUID` | Sim | `NULL` | FK → `User.id`; responsável |
| `type` | `StockMovementType` | Não | — | `ENTRY` ou `EXIT` |
| `quantity` | `INTEGER` | Não | — | Quantidade positiva; CHECK `quantity > 0` |
| `supplierId` | `UUID` | Sim | `NULL` | FK → `Supplier.id` |
| `unitCost` | `DECIMAL(12,2)` | Sim | `NULL` | Custo unitário; CHECK nulo ou `>= 0` |
| `recipient` | `TEXT` | Sim | `NULL` | Destinatário, quando aplicável |
| `notes` | `TEXT` | Sim | `NULL` | Observações |
| `createdAt` | `TIMESTAMP(3)` | Não | `CURRENT_TIMESTAMP` | Data/hora da movimentação |

### 2.6 `Supplier` — fornecedores

Armazena os dados dos fornecedores. A desativação é lógica para preservar o histórico.

| Campo | Tipo PostgreSQL | Nulo? | Default | Chave/regra/descrição |
|---|---|---:|---|---|
| `id` | `UUID` | Não | Gerado pelo Prisma | PK |
| `name` | `TEXT` | Não | — | Nome |
| `taxId` | `TEXT` | Sim | `NULL` | UNIQUE quando informado |
| `email` | `TEXT` | Sim | `NULL` | Email de contato |
| `phone` | `TEXT` | Sim | `NULL` | Telefone |
| `address` | `TEXT` | Sim | `NULL` | Endereço |
| `notes` | `TEXT` | Sim | `NULL` | Observações |
| `isActive` | `BOOLEAN` | Não | `true` | Situação |
| `createdAt` | `TIMESTAMP(3)` | Não | `CURRENT_TIMESTAMP` | Criação |
| `updatedAt` | `TIMESTAMP(3)` | Não | Gerenciado pelo Prisma | Última atualização |

### 2.7 `Report` — relatórios persistidos

Armazena um snapshot do relatório gerado. `details` conserva os dados exibidos no momento da geração, mesmo que o inventário mude depois. `generatedById` é opcional para preservar o relatório caso o usuário relacionado deixe de existir.

| Campo | Tipo PostgreSQL | Nulo? | Default | Chave/regra/descrição |
|---|---|---:|---|---|
| `id` | `UUID` | Não | Gerado pelo Prisma | PK |
| `type` | `ReportType` | Não | — | `INVENTORY_OVERVIEW`, `MOVEMENT_HISTORY` ou `LOW_STOCK` |
| `generatedAt` | `TIMESTAMP(3)` | Não | `CURRENT_TIMESTAMP` | Data/hora de geração |
| `details` | `JSONB` | Não | — | Snapshot: filtros, resumo e linhas do relatório conforme o tipo |
| `generatedById` | `UUID` | Sim | `NULL` | FK → `User.id`; gerador; `ON DELETE SET NULL` |

**Conteúdo de `details` por tipo:**

- `INVENTORY_OVERVIEW`: resumo de produtos ativos, unidades totais, produtos com estoque baixo/zerado e lista de produtos com preço, categoria, saldo, mínimo, unidade e situação.
- `LOW_STOCK`: totais de produtos abaixo do mínimo e zerados; lista de produtos baixos e lista separada de produtos sem estoque.
- `MOVEMENT_HISTORY`: filtros de período/produto/tipo, resumo de entradas e saídas e até 1.000 movimentações detalhadas. O resumo informa a quantidade total e se a lista foi truncada.

Os filtros de data usam `YYYY-MM-DD`; quando não informados, a API considera os 30 dias mais recentes até a data atual. A API valida datas e rejeita intervalo invertido. O histórico é ordenado da movimentação mais recente para a mais antiga.

### 2.8 `ReportStockMovement` — associação relatório/movimentação

Tabela associativa que registra quais movimentações compõem um relatório do tipo `MOVEMENT_HISTORY`. A chave primária composta impede duplicar a mesma associação.

| Campo | Tipo PostgreSQL | Nulo? | Default | Chave/regra/descrição |
|---|---|---:|---|---|
| `reportId` | `UUID` | Não | — | PK composta; FK → `Report.id`; `ON DELETE CASCADE` |
| `movementId` | `UUID` | Não | — | PK composta; FK → `StockMovement.id`; `ON DELETE RESTRICT` |

Relatórios de inventário e de estoque baixo não criam vínculos nessa tabela, pois são snapshots do estado dos produtos, não listas de movimentações.

## 3. Tipos enumerados

### `UserRole`

| Valor | Significado |
|---|---|
| `ADMIN` | Administrador; administra usuários e possui acesso gerencial |
| `MANAGER` | Gestor; mantém cadastros e gera relatórios |
| `OPERATOR` | Operador; executa operações operacionais permitidas; não gera relatórios |

### `StockMovementType`

| Valor | Efeito no saldo |
|---|---|
| `ENTRY` | Aumenta `Product.quantity` |
| `EXIT` | Diminui `Product.quantity`, sem permitir saldo negativo |

### `ReportType`

| Valor | Conteúdo |
|---|---|
| `INVENTORY_OVERVIEW` | Posição atual do inventário |
| `MOVEMENT_HISTORY` | Histórico filtrável de entradas/saídas |
| `LOW_STOCK` | Produtos abaixo do mínimo e sem estoque |

## 4. Relacionamentos e integridade referencial

| Origem | Cardinalidade | Destino | Regra |
|---|---|---|---|
| `Session.userId` | N:1 obrigatório | `User.id` | Uma sessão pertence a um usuário |
| `Product.categoryId` | N:1 opcional | `Category.id` | Um produto pode não ter categoria |
| `StockMovement.productId` | N:1 obrigatório | `Product.id` | Cada movimento pertence a um produto |
| `StockMovement.performedById` | N:1 opcional | `User.id` | Responsável opcional |
| `StockMovement.supplierId` | N:1 opcional | `Supplier.id` | Fornecedor opcional |
| `Report.generatedById` | N:1 opcional | `User.id` | Um relatório pode não ter gerador associado |
| `ReportStockMovement.reportId` | N:1 obrigatório | `Report.id` | Cada associação pertence a um relatório |
| `ReportStockMovement.movementId` | N:1 obrigatório | `StockMovement.id` | Cada associação referencia uma movimentação |

A relação entre `Report` e `StockMovement` é N:N por meio de `ReportStockMovement`. As migrations definem FKs com `ON UPDATE CASCADE`; exclusão de relatório remove suas associações (`CASCADE`), exclusão de movimentação referenciada é restringida (`RESTRICT`) e exclusão de usuário gerador preserva o relatório (`SET NULL`).

## 5. Índices, restrições e unicidade

| Tabela | Tipo | Colunas/expressão | Finalidade |
|---|---|---|---|
| `User` | PK | `id` | Identificação única |
| `User` | UNIQUE | `email` | Email exclusivo |
| `Session` | PK | `id` | Identificação única |
| `Session` | UNIQUE | `tokenHash` | Hash de sessão exclusivo |
| `Session` | INDEX | `userId` | Consultas por usuário |
| `Session` | INDEX | `expiresAt` | Consultas por expiração |
| `Category` | PK | `id` | Identificação única |
| `Category` | UNIQUE | `name` | Nome exclusivo |
| `Product` | PK | `id` | Identificação única |
| `Product` | UNIQUE | `sku` | SKU exclusivo |
| `Product` | INDEX | `categoryId` | Consulta por categoria |
| `Product` | INDEX | `isActive`, `name` | Lista por situação/nome |
| `Product` | CHECK | `price >= 0` | Impede preço negativo |
| `StockMovement` | PK | `id` | Identificação única |
| `StockMovement` | INDEX | `productId`, `createdAt` | Histórico por produto/data |
| `StockMovement` | INDEX | `performedById` | Consulta por responsável |
| `StockMovement` | INDEX | `supplierId` | Consulta por fornecedor |
| `StockMovement` | INDEX | `type`, `createdAt` | Consulta por tipo/data |
| `StockMovement` | CHECK | `quantity > 0` | Impede quantidade não positiva |
| `StockMovement` | CHECK | `unitCost IS NULL OR unitCost >= 0` | Impede custo negativo |
| `Supplier` | PK | `id` | Identificação única |
| `Supplier` | UNIQUE | `taxId` | Identificador fiscal exclusivo quando preenchido |
| `Supplier` | INDEX | `name` | Busca por nome |
| `Supplier` | INDEX | `isActive`, `name` | Lista por situação/nome |
| `Report` | PK | `id` | Identificação única |
| `Report` | INDEX | `type`, `generatedAt` | Histórico por tipo/data |
| `Report` | INDEX | `generatedById` | Consulta por usuário gerador |
| `ReportStockMovement` | PK composta | `reportId`, `movementId` | Impede associação duplicada |
| `ReportStockMovement` | INDEX | `movementId` | Consulta de relatórios por movimentação |

## 6. Regras de negócio relacionadas ao modelo

1. O SKU é obrigatório e único.
2. O saldo do produto é alterado por movimentações, não por edição direta do cadastro.
3. A quantidade de uma movimentação deve ser positiva.
4. `ENTRY` aumenta e `EXIT` diminui o saldo.
5. Uma saída não pode deixar o saldo negativo.
6. Atualização do saldo e criação do histórico pertencem à mesma transação.
7. Senhas e tokens são armazenados como hashes, não em texto puro.
8. Apenas `ADMIN` e `MANAGER` podem acessar a API de relatórios; `OPERATOR` não recebe a opção na interface e não é autorizado pela rota.
9. Cada relatório gerado é persistido como snapshot em `Report.details`.
10. O histórico de movimentações associa os movimentos incluídos por `ReportStockMovement`; os outros tipos de relatório não geram associações nessa tabela.

## 7. Decisões de modelagem

- Entradas e saídas compartilham `StockMovement`, diferenciadas pelo enum `StockMovementType`; não existem tabelas separadas `Entry` e `Exit`.
- Usuários/funcionários são representados por `User`, que combina identidade, credenciais e perfil; não existe uma tabela `Employee` separada.
- Relatórios persistidos usam `Report` com `details JSONB` para preservar o conteúdo gerado no momento da solicitação.
- `ReportStockMovement` materializa a relação N:N entre relatórios de histórico e movimentações, com chave primária composta.
- O arquivo CSV é exportado pela interface a partir dos detalhes carregados; o banco persiste o snapshot JSON e não um arquivo CSV.
- `Session` é separada de `User` para permitir múltiplas sessões, expiração e revogação.

## 8. Manutenção do documento

Ao alterar `backend/prisma/schema.prisma` ou uma migration, revisar este dicionário, os diagramas de classes e o ER. O schema e as migrations são a fonte técnica de verdade; este documento é a descrição acadêmica do modelo implementado.
