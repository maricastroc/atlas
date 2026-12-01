# Identidade visual e experiência

As pranchas estão na tela de design: https://claude.ai/artifact/M5PatmLZk8HwG2H1yfKNqi

## Estado da decisão

**Consolidada em 30/11/2026.** O sistema está em [sistema.md](sistema.md) e as decisões são a D17, a D18 e a D19 de [decisoes.md](../decisoes.md).

- Vigília é a experiência principal, com o globo no tratamento Natural. Prancha é a experiência editorial complementar, no mesmo globo.
- Títulos em Newsreader, rótulos em Archivo Narrow, tempo e medidas em Fragment Mono.
- Ficaram de fora a direção Traço, o tratamento Anil e os títulos em didone. A Gravura fica guardada como candidata para o Arquivo, sem decisão.

O restante deste arquivo é o histórico das duas rodadas de estudo.

## Segunda rodada: a fotografia e a página

A Vigília é o planeta fotografado agora. A Prancha é a página em que ele é anotado. O globo, a letra e as marcas das três bases são os mesmos nos dois mundos, e um gesto ("Ler a prancha") leva de um ao outro sem trocar de tela.

O estudo é um protótipo interativo no app, sobre o motor real:

```bash
pnpm dev
```

Depois abrir `http://localhost:3000/estudo`. O relógio do estudo começa em 29/11/2026, 17:15 UTC, a hora do feed salvo, para que os quatro momentos do dia sejam sempre os mesmos.

| Parâmetro | Efeito |
|---|---|
| `v=anil`, `v=gravura` | Abre um tratamento que ficou só como estudo. Sem o parâmetro, o Natural consolidado. |
| `tipo=didone` | Títulos e números em Bodoni Moda, variação que não entrou. |
| `cena=momento:noto`, `cena=onda:noto:372`, `cena=prancha:noto`, `cena=voo:noto:0.5` | Abre parado numa cena, para captura. Momentos: `atlantico`, `los-angeles`, `molucas`, `yukon`, `noto`. |
| `fps=agora`, `fps=replay` | Mede 10 s de quadros, mostra no título da aba e grava em `docs/medicoes/brutas`. |

### O que o protótipo faz

- **Agora:** plano de abertura em ângulo sobre a linha do anoitecer, calculado pela posição do Sol. Câmera em deriva lenta.
- **Momento:** a câmera voa em arco de grande círculo, sobe no meio do caminho, e o relógio viaja junto até a hora do acontecimento. Para datas distantes, o globo gira só até a hora do dia certa e a data troca na chegada.
- **Reconstituição:** 19 s. A câmera recua junto com a onda P, as estações acendem quando a frente chega, a legenda muda por capítulo e o eixo passa a contar minutos.
- **Prancha:** o mesmo globo troca de luz em 1,6 s (a noite vira aguada, as luzes viram ouro, entram a gratícula e as fronteiras tracejadas) e a folha de texto entra pela direita, com notas numeradas por base.
- **Sonda:** o cursor sobre o globo mostra coordenadas, estado da luz, hora solar e altura do Sol. Sobre um tremor, mostra magnitude, hora e profundidade.
- **Eixo de luz:** a faixa é a luz do lugar no centro da imagem (ou do epicentro) ao longo do tempo. As hastes são os tremores, os numerais são os momentos, o futuro fica hachurado.
- **Marca viva:** o disco ao lado do nome mostra quanto do hemisfério à vista está iluminado.

### O que entrou no motor

| Peça | Arquivo | Nota |
|---|---|---|
| Tratamentos `vigilia` e `prancha` e a mistura entre os dois | `apps/web/src/engines/maplibre/looks.ts` | São a identidade. O motor usa `vigilia` quando ninguém pede outro. |
| Tratamentos de estudo: `fase0`, `vigilia-r1`, `prancha-r1`, `traco-r1`, `anil`, `gravura` | `looks-study.ts` | Os da rodada 1 não mudaram, só ganharam o sufixo. |
| Base de dia Blue Marble com relevo e batimetria | `style.ts` | Tiles do GIBS, mais uma cópia de baixa resolução por baixo para não aparecer retângulo escuro em recuo rápido. |
| Atmosfera própria | `atmosphere-layer.ts` | Casca a 150 km, calculada por raio de visão. Substitui o véu do MapLibre. |
| Crepúsculo, núcleo e halo das luzes | `night-layer.ts` | A curva de escurecimento termina em −9° em vez de −18°. |
| Marcas de tremor em anel, frente de onda tracejada, estações | `engine.ts` | Só nos tratamentos novos. |
| Troca de tratamento ao vivo, margem, sonda, visibilidade | `engine.ts`, `types.ts` | `setLook`, `setPadding`, `pick`, `visible`, `setScene`. |
| Voo de câmera e frente de onda | `packages/core/src/camera.ts`, `waves.ts` | Com testes. |
| Direção de câmera, replay e fusão | `apps/web/src/vigilia/director.ts` | |

A interface do estudo só anima `transform` e `opacity` (D15). A posição dos rótulos sobre o globo e o cursor do eixo são escritos direto no estilo a cada quadro, sem animação de CSS.

### O que é real, calculado, aproximado e declarado

- **Observado:** todos os tremores (USGS, `fixtures/usgs`), as estações das redes IU, II, IC e G em 1º/1/2024 (EarthScope, `fixtures/earthscope`).
- **Calculado:** posição do Sol, hora solar, nascer e pôr do Sol, distâncias, contagens e a busca no catálogo. Os números dos cartões foram conferidos com o núcleo antes de entrar no texto.
- **Reconstrução aproximada:** a frente de onda e a chegada às estações. A tabela de tempos de percurso em `packages/core/src/waves.ts` vem de valores típicos do modelo iasp91, de memória, e está marcada como aproximada. Na tela ela aparece sempre tracejada e com ≈.
- **Declarado como escolha de imagem:** a atmosfera tem a espessura ampliada (150 km, contra cerca de 100 km visíveis numa foto). A imagem de dia é a composição sem nuvens de 2004 do Blue Marble, não o tempo de hoje. A lista de estações é a de 2024 também nos momentos de 2026.

### Achados da rodada

- **O serviço de tempos de percurso do EarthScope foi aposentado** (resposta "This service has been retired" em 29/11/2026). A tabela conferida não pode mais vir de lá. Proposta para a fase 1: calcular os tempos a partir do modelo ak135 publicado e testar contra valores de referência.
- **Um brilho atrás da frente de onda foi testado e retirado.** Ele era enfeite, preenchia o disco inteiro em vez de sumir atrás da frente e a causa não ficou clara dentro do tempo dado. A linha tracejada sozinha diz o que precisa.
- **Uma faixa alaranjada no terminador também saiu.** Vista do espaço, a cor quente fica no ar do limbo, não no chão.
- **Custo:** no Chrome, 60 quadros por segundo parado e durante o replay (p95 de 17 ms, em `docs/medicoes/brutas/2026-11-30`).
- **Safari:** a tela abre e desenha certo, mas a sonda de 10 s ficou sem medição válida, porque a janela do Safari estava em outro Espaço e o macOS pausa os quadros. Para medir, com `pnpm bench:serve` rodando, abrir `http://localhost:3000/estudo?fps=agora` numa janela visível e esperar 15 s.

### Antes de virar produto

- Os tiles do Blue Marble vêm direto do GIBS no protótipo. Em produção, hospedar no R2 e decidir isso em `docs/decisoes.md`.
- Nomes de lugar em português para tremores fora dos cinco momentos (GeoNames, já previsto).
- Movimento reduzido: quem pede menos movimento precisa de corte seco no lugar do voo e do replay.
- A sonda ainda não tem equivalente por teclado nem por toque.
- O celular foi só conferido, não desenhado em detalhe.

### Como refazer as capturas

Com o servidor rodando:

```bash
node scripts/bench/frame.ts --scale=1.5 --frames="docs/identidade/rodada-2/agora.jpg::/estudo?cena=agora"
```

```bash
node scripts/bench/film.ts --out=/caminho/para/os/quadros
```

O primeiro captura cenas paradas (vários quadros separados por `;;`). O segundo conduz o fluxo ao vivo, do voo até a volta da Prancha, e salva os quadros em sequência.

## Primeira rodada

Três direções, três pranchas cada: a tela Agora, um Momento em replay e a folha de sistema (tipografia, cor, as três bases, ícones, eixo do tempo, movimento e a página do momento no celular).

| Direção | Ideia | Tipos | Onde mora a autoria |
|---|---|---|---|
| A · Vigília | Um documentário que acontece agora | Jost, Spectral, DM Mono | Na luz e na câmera |
| B · Prancha | Um atlas que se imprime sozinho | Newsreader, Archivo Narrow, Fragment Mono | Na tipografia e nas notas |
| C · Traço | O planeta como partitura | Barlow Condensed, Hanken Grotesk, Martian Mono | Na linha e no número |

### O que é real nas pranchas da primeira rodada

- **O globo:** todas as imagens saíram do motor do Atlas (MapLibre com deck.gl), com três tratamentos hoje guardados em `apps/web/src/engines/maplibre/looks-study.ts`. Nada foi ilustrado à mão. As chapas ficam em `docs/identidade/chapas` e são refeitas com `node scripts/bench/plates.ts`.
- **Os quatro momentos de 29/11/2026:** saíram do feed do USGS salvo em `fixtures/usgs/all_day.geojson`. Os títulos foram escritos à mão para o estudo, mas todo número vem do dado:
  - Los Angeles: tremor de 5,0 seguido de 122 outros na mesma área em 23 horas.
  - Yukon: tremor de 5,1; o catálogo do USGS não tem nenhum de magnitude 5 ou mais num raio de 300 km de 1973 até a véspera.
  - Mar das Molucas: seis tremores de 4,5 a 5,4 em oito horas.
  - Dorsal Mesoatlântica: tremor de 5,3 a 1.336 km de Fortaleza.
- **Noto, 1º de janeiro de 2024:** evento `us6000m0xl` do USGS, com a sequência salva em `fixtures/usgs/noto-2024.geojson`.
  - Magnitude 7,5, a 10 km de profundidade, 426 relatos de quem sentiu.
  - Um abalo de 5,8 quatro minutos antes.
  - 65 réplicas de magnitude 4 ou mais em 24 horas; a maior, de 6,2, oito minutos e meio depois.
  - Num raio de 300 km, só o terremoto de Niigata de 1964 (7,6) foi maior desde 1900.
  - O Sol estava 4,7° acima do horizonte e se pôs 33 minutos depois (calculado pelo núcleo).
- **As estações:** coordenadas reais das redes IU, II, IC e G, do serviço de estações do EarthScope.
- **O arquivo:** 13.289 tremores de magnitude 5,5 ou mais, de 2000 a 2026, em `fixtures/usgs/m55-2000-2026.json`.

### Referências que orientaram cada direção

- **Vigília:** fotografia noturna feita da Estação Espacial; letreiros de documentário de natureza; a tipografia geométrica de placas e títulos da era espacial; códigos de tempo de montagem.
- **Prancha:** atlas impressos em dois hemisférios; a convenção cartográfica de itálico para águas e caixa alta para terras; cartas celestes com ouro sobre azul; notas de rodapé de publicação científica.
- **Traço:** cartazes do estilo suíço e sinalização viária; registros de sismógrafo em tambor; gráficos de crista empilhados.
