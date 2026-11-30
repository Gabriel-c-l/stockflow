# Estilos do StockFlow

[English](README.md) | [Português (Brasil)](README.pt-BR.md)

Mantenha os estilos em uma camada de responsabilidade bem definida para evitar divergências visuais e cadeias de sobrescrita.

- `globals.css`: reset, estrutura da aplicação e primitivas genéricas de interface compartilhadas por várias telas.
- `visual-consistency.css`: tokens semânticos de cor para temas claro/escuro e sobrescritas compartilhadas de tema. Adicione cores compartilhadas aqui como tokens `--sf-*` e utilize-os nos estilos dos componentes.
- `accessibility-theme.css`: escala de texto e ajustes específicos de acessibilidade. Evite usá-lo como uma segunda paleta geral de tema.
- `auth-theme.css`: somente a experiência de autenticação fora da sessão.
- `sidebar-collapse.css`: alterações de layout necessárias para a sidebar recolhível.
- `settings.css`, `users.css` e `stock-movements-fix.css`: somente layout e estilos específicos de telas. Não redefina aqui botões, cards, avatares, badges ou cores de tema compartilhados.

Antes de adicionar um seletor, pesquise as folhas de estilo existentes pela classe. Reutilize uma classe ou componente compartilhado quando o comportamento visual for o mesmo. Prefira tokens semânticos em vez de cores claras/escuras fixas e evite `!important`, exceto quando um componente de terceiros ou estilo inline tornar isso necessário.

A ordem de importação das folhas de estilo está definida em `src/main.tsx`: primeiro os estilos base, depois os refinamentos específicos de tela e, por último, os estilos de tema compartilhados para que os tokens tenham precedência.
