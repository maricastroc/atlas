# Atlas

Globo interativo que mostra o planeta agora, detecta sozinho acontecimentos notáveis, reconstitui cada um num replay e explica o fenômeno para quem não é especialista.

Proposta completa de produto e arquitetura: https://claude.ai/artifact/H8yrGCKxwT9k2iLzRrqH6t (ler com a ferramenta Artifact, action "read").

## Decisões tomadas

Não reabrir sem um dado novo.

- Uma superfície só: o globo com um eixo de tempo, em três estados (Agora, Momento, Arquivo), mais o Em breve.
- Primeira versão com cinco categorias: terremotos, emergências aéreas, ciclones, auroras e passagens visíveis da Estação Espacial.
- Emergências aéreas só são publicadas depois do desfecho. Conflitos e temas militares ficam fora.
- Tom calmo e curioso, nunca de painel de crise.
- O nome divide buscas com o ATLAS (alerta de asteroides) e com o Atlas Obscura: a marca leva um subtítulo fixo.
- Stack: TypeScript e Node.js de ponta a ponta. Sem Laravel, sem Python, sem Redis.
  - Monorepo com pacotes compartilhados.
  - Next.js na Vercel.
  - Motor Node numa VPS: coleta, detecção, replays, pg-boss e gateway com uWebSockets.js.
  - Postgres com PostGIS e TimescaleDB. Cloudflare R2 para replays, prévias e backups.
- Não adicionar serviço, linguagem ou dependência sem uma justificativa arquitetural concreta, apresentada antes de instalar.
- Globo: MapLibre GL JS 6 com deck.gl 9.4, decidido na fase 0 em 29/11/2026 (evidências em docs/fase-0.md). O Cesium foi só para a comparação.
- O globo é o meio de interação, não o produto. O produto é o momento: um acontecimento real detectado, contextualizado, explorável no tempo e reconstituído.
- Identidade consolidada em 30/11/2026 (D17 a D19, sistema em docs/identidade/sistema.md): a Vigília é a fotografia, a Prancha é a página.
  - Vigília é a experiência principal, com o globo no tratamento Natural. Prancha é a experiência editorial complementar, no mesmo globo.
  - Letras: Newsreader, Archivo Narrow e Fragment Mono.
  - Todo efeito visual precisa de um motivo físico ou narrativo. Escolha de imagem é declarada.

## Comandos

- `pnpm dev`: app em desenvolvimento.
- `pnpm test` e `pnpm typecheck`: testes do núcleo e checagem de tipos.
- `pnpm fixtures`: baixa uma vez os dados de teste (CelesTrak, USGS, Black Marble).
- `pnpm bench:serve` e os scripts em `scripts/bench`: medições, como descrito em `docs/medicoes/README.md`.
- Decisões de arquitetura ficam em `docs/decisoes.md`.
- `/estudo` no app é o protótipo de referência da identidade. `scripts/bench/frame.ts` e `scripts/bench/film.ts` refazem as capturas.

## Fases

0 prova técnica do globo (encerrada), 1 primeiro ciclo com terremotos, 2 mais categorias, 3 produto. Detalhes na seção "Escopo e evolução" da proposta e no plano em docs/fase-1.md.

## Como trabalhar

- Falar em português do Brasil. Feedback honesto e direto, com o veredito primeiro.
- Não escrever comentários no código.
- Não fazer commit, push ou reset sem pedido. Em commits, não colocar o Claude como coautor.
- Textos de interface com frases simples e sem travessão.
- Termos, limites e versões de fontes e bibliotecas mudam: conferir na documentação oficial no dia de usar, em vez de confiar na proposta.
- Fontes com limite de download (como o CelesTrak) são baixadas uma vez e salvas como fixture.
- Investigações com tempo fechado: uma hipótese, uma medição curta que a derrube ou confirme, e uma decisão. Nada de ciclos longos de benchmark e otimização.
- A estética pesa tanto quanto a engenharia. Propostas visuais concretas vêm antes de consolidar qualquer interface (ver docs/identidade/README.md).
- Todo dado declara a base: observado, calculado ou reconstrução aproximada (D16 em docs/decisoes.md).
- Interface por cima do globo só anima `transform` e `opacity` (D15). Mudança de interface passa pela sonda de 10 s no Safari.
