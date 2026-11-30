# Frontend do StockFlow

[English](README.md) | [Português (Brasil)](README.pt-BR.md)

O frontend é uma aplicação React 19 e TypeScript construída com Vite 8. Durante o desenvolvimento local, comunica-se com a API do StockFlow por meio do proxy `/api`.

## Requisitos

- Node.js 24 (a mesma linha de runtime utilizada pelo backend).
- npm.
- API do StockFlow em execução em `http://localhost:3333`.
- PostgreSQL disponível para o backend.

## Configuração

```powershell
cd frontend
npm ci
Copy-Item .env.example .env
npm run dev
```

O Vite disponibiliza a aplicação em `http://localhost:5173`. Requisições para `/api/*` são encaminhadas ao backend, com remoção do prefixo `/api`. Configure `VITE_API_PROXY_TARGET` quando a API estiver em outro endereço. As requisições do navegador incluem credenciais porque a autenticação utiliza cookie de sessão HttpOnly.

A lista de origens CORS do backend deve incluir `http://localhost:5173` por meio de `CORS_ORIGINS`.

## Funcionalidades

- Login e gerenciamento de sessão.
- Preferência de idioma por usuário: inglês (`en`) e português brasileiro (`pt-BR`).
- Dashboard e visão geral do inventário.
- Administração de produtos, categorias, fornecedores e usuários conforme as permissões do perfil.
- Fluxos de entrada e saída de estoque e histórico de movimentações.
- Relatórios persistidos de inventário, histórico de movimentações e estoque baixo.
- Histórico de relatórios e exportação CSV.
- Configurações e suporte a tema claro/escuro.

## Scripts

- `npm run dev` — inicia o servidor de desenvolvimento.
- `npm run typecheck` — executa as verificações TypeScript do projeto.
- `npm run test:run` — executa uma vez a suíte Vitest do frontend.
- `npm run build` — verifica os tipos e cria o build de produção.
- `npm run preview` — visualiza o build de produção.

## Estrutura

```text
src/
├── app/                 # Rotas e composição da aplicação
├── components/
│   ├── layout/          # Sidebar, topbar e estrutura da aplicação
│   └── ui/              # Componentes de interface compartilhados
├── features/
│   ├── auth/
│   ├── categories/
│   ├── dashboard/
│   ├── products/
│   ├── reports/
│   ├── settings/
│   ├── stock-movements/
│   ├── suppliers/
│   └── users/
├── lib/                 # Cliente API, tipos de domínio, i18n e utilitários
├── styles/              # Estilos globais e tokens de design
└── main.tsx
```

## Integração com a API e estado dos testes

O cliente de API está integrado às rotas de autenticação, dashboard, produtos, categorias, fornecedores, movimentações, usuários e relatórios. O controle de acesso é aplicado pelo middleware do backend; a visibilidade no frontend não é a fronteira de segurança.

A suíte Vitest atual do frontend contém cinco arquivos e 21 testes, cobrindo utilitários, datas, internacionalização, permissões e funções auxiliares de relatórios. Na execução #31 do GitHub Actions (commit `12473f9`), typecheck, testes e build do frontend foram aprovados. Esses testes não cobrem todas as telas por meio de interações end-to-end no navegador; ampliar os testes de interface continua sendo uma melhoria recomendada.
