# Usuários e acesso — backend

[English](USERS-ACCESS-BACKEND.md) | [Português (Brasil)](USERS-ACCESS-BACKEND.pt-BR.md)

## Matriz de autorização

- `ADMIN`: acesso completo; somente `ADMIN` pode administrar usuários.
- `MANAGER`: consulta dashboard e inventário; cria, atualiza e desativa produtos, categorias e fornecedores; registra movimentações; acessa relatórios.
- `OPERATOR`: consulta dashboard e inventário; registra movimentações; não pode administrar produtos, categorias, fornecedores ou usuários e não pode acessar relatórios.

A autorização é aplicada pelo middleware do Express, não apenas pela visibilidade dos itens no frontend.

## Endpoints (todos exigem uma sessão autenticada de ADMIN)

- `GET /users` — lista usuários; hashes de senha nunca são selecionados.
- `POST /users` — cria usuário. Corpo: `{ "name", "email", "password", "role" }`; a senha deve conter de 12 a 128 caracteres.
- `PATCH /users/:id` — atualiza `name`, `email`, `role` e/ou `isActive`.
- `DELETE /users/:id` — desativa o usuário e revoga as sessões ativas.

A API impede a autodesativação e impede desativar/rebaixar o último administrador ativo. A desativação revoga todas as sessões da conta.

Não é necessária uma migration adicional: o schema existente `User`, `Session` e `UserRole` suporta esses recursos.
