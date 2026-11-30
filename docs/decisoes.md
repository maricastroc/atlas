# Registro de decisões

Cada entrada diz o que foi decidido, por quê, e o que faria a decisão mudar. As decisões de produto e de stack anteriores ao código estão na proposta e no `CLAUDE.md`.

## 2026-11-29 · Fase 0

### D0. Motor do globo: MapLibre GL JS 6 com deck.gl 9.4

- **Decisão:** aceita em 29/11/2026, com base no relatório em [fase-0.md](fase-0.md).
- **Por quê:** empate a 60 Hz, mais folga no Chrome, menos memória de GPU, menos JavaScript, e o único caminho que chegou ao visual da proposta.
- **Risco aceito:** no Safari do Mac os dois motores ficaram entre 23 e 33 qps, sem depender da resolução. Precisa ser entendido e resolvido no começo da fase 1, porque o iPhone usa o mesmo WebKit.
- **Muda se:** o MapLibre não chegar a 30 qps num iPhone intermediário depois das otimizações da fase 1.

### D1. Monorepo com pnpm e catálogo de versões

- **Decisão:** `pnpm` workspaces com `apps/web` e `packages/core`. Versões exatas no catálogo do `pnpm-workspace.yaml`.
- **Por quê:** cada pacote só enxerga as próprias dependências, e o deck.gl e o MapLibre lançam várias versões por mês. O catálogo fixa as duas num lugar só.
- **Muda se:** o número de pacotes crescer a ponto de precisar de cache de tarefas (Turborepo).

### D2. Núcleo em TypeScript puro, sem etapa de build

- **Decisão:** `@atlas/core` exporta `src/index.ts` direto. O Next o transpila (`transpilePackages`). Os testes usam o executor nativo do Node 22 (`node --test`), que já lê TypeScript.
- **Por quê:** zero dependência de teste, e o mesmo código roda no navegador, nos testes e, na fase 1, no motor.
- **Muda se:** o motor exigir um pacote publicado ou uma versão do Node sem remoção de tipos.

### D3. Relógio único e quadro sincronizado

- **Decisão:** um relógio (`createClock`) é a única fonte de tempo. A cada quadro, `computeFrame(t)` calcula o Sol, a Estação Espacial e a janela de terremotos para o mesmo instante, e os dois motores recebem o mesmo quadro.
- **Por quê:** é a base do eixo do tempo e do replay. Os testes garantem que nada fica para trás quando o tempo é arrastado.

### D4. Dia e noite calculados no núcleo, desenhados por shader próprio

- **Decisão:** posição do Sol pelo algoritmo de baixa precisão de Vallado (`satellite.js`, 0,01°), conferida em teste contra o algoritmo do NOAA de 1990 a 2045 e contra equinócios, solstícios e equação do tempo publicados pelo USNO. O escurecimento usa uma tabela de iluminância típica de céu limpo por altura do Sol (cerca de 400 lux no pôr do sol, 3 lux no fim do crepúsculo civil, 0,008 lux no fim do náutico) e escurece proporcionalmente ao logaritmo, que é como o olho percebe.
- **Por quê:** o MapLibre não tem dia e noite. O Cesium tem, mas usa iluminação difusa (lei do cosseno), que escurece a paisagem bem antes do pôr do sol.
- **Atenção:** os valores de iluminância são ordens de grandeza para céu limpo, não fotometria. Servem para a transição parecer certa, não para medir.

### D5. Ocultar o lado de trás do globo com uma camada só de profundidade

- **Decisão:** a camada de noite é desenhada duas vezes: uma visível, na superfície, e outra só no buffer de profundidade, 20 km abaixo, para esconder trilhas e pontos do hemisfério de trás. Todas as camadas do deck.gl ficam no mesmo grupo do MapLibre (`beforeId` da primeira camada de rótulos).
- **Por quê:** o deck.gl não oculta sozinho o que está atrás do globo, e o MapLibre dá a cada grupo de camadas uma faixa própria do buffer de profundidade.

### D6. Quatro tipos de dado, sempre à vista

- **Decisão:** toda camada leva uma proveniência: real (medido e recebido agora), histórico (medido e guardado), calculado ou previsto (saída de modelo; vira "previsto" quando o instante está no futuro) e sintético (inventado para teste). A legenda mostra o tipo, a fonte e a idade do dado.
- **Por quê:** é a promessa de transparência da proposta. A Estação Espacial, por exemplo, é sempre calculada a partir de elementos orbitais com data, nunca uma posição medida.

### D7. Gravação de medições só no ambiente local

- **Decisão:** `POST /api/bench` só grava com `ATLAS_BENCH_RECORD=1`, sem a variável `VERCEL` e com host local ou de rede privada. Nome de arquivo gerado no servidor, corpo limitado a 2 MB.

### D8. Comparação em condições equivalentes

- **Decisão:** mesmos dados, mesmo gerador de trilhas com semente, mesmo roteiro de câmera convertido para cada motor, mesmo campo de visão vertical (36,87°), mesma razão de pixels e MSAA desligado nos dois. Cada motor usa o caminho idiomático dele: atributos binários no deck.gl, `PointPrimitiveCollection` e uma primitiva com shader próprio no Cesium.
- **Por quê:** a pergunta da fase 0 é quanto custa fazer o Atlas em cada motor, não qual motor ganha num teste artificial.

### D9. `@cesium/engine` em vez do pacote `cesium`

- **Decisão:** o protótipo usa `@cesium/engine` 26.5.0, que é o motor do `cesium` 1.147.0 sem os widgets de interface.
- **Por quê:** o Atlas não usaria os widgets, e eles inflariam o tamanho medido do Cesium. Assim a comparação de tamanho é justa com o Cesium.

### D10. Fontes hospedadas no projeto

- **Decisão:** IBM Plex Sans, Sans Condensed e Mono (licença OFL), só o subconjunto latino, em `apps/web/src/app/fonts`, via `next/font/local`.
- **Por quê:** o build travava esperando o Google Fonts. Build não deve depender de rede.

### D11. Patch no `satellite.js` 7.2.0

- **Decisão:** um patch do pnpm (`patches/satellite.js@7.2.0.patch`) remove do ponto de entrada a reexportação do runtime WebAssembly com threads.
- **Por quê:** esse runtime importa `node:module` e `node:worker_threads`. O webpack falha e o Turbopack trava sem erro no build de produção. O Atlas usa só o SGP4 em JavaScript. O mapa de exports do pacote não permite importar só essa parte.
- **Muda se:** o pacote publicar uma entrada sem WebAssembly. Vale abrir uma issue no projeto.

### D12. Tailwind removido

- **Decisão:** CSS próprio com variáveis, no lugar do Tailwind que veio com o modelo do Next.
- **Por quê:** a interface da fase 0 é pequena e a direção visual pede controle fino de tipografia e camadas.

### D13. Trilhas como linhas finas com fade calculado na GPU

- **Decisão:** as trilhas usam uma camada própria do deck.gl (`TrailLinesLayer`): segmentos de linha simples, com o carimbo de tempo em cada vértice e o fade calculado no shader. É a mesma técnica da primitiva usada no Cesium. O `TripsLayer` continua acessível com `?debug=trips`.
- **Por quê:** o `TripsLayer` desenha cada segmento como uma faixa larga com junções, cerca de seis vezes mais vértices. Com 50 mil trilhas a 60 Hz, ele ficou em 16 qps e a linha fina em 57 qps. Para replays com milhares de aviões, a linha fina é o caminho certo. A faixa larga fica para as poucas trilhas em destaque de um momento.
- **Muda se:** for preciso largura maior que 1 pixel em muitas trilhas ao mesmo tempo. Aí a saída é gerar a faixa no shader com instâncias simples, sem junções.

### D14. Pontos em movimento com posições de três componentes

- **Decisão:** as posições que mudam a cada quadro vão para o deck.gl como `Float32Array` de três componentes (lon, lat, altura).
- **Por quê:** com dois componentes, o deck.gl percorre todos os pontos em JavaScript para completar o terceiro. Com três, ele só envia o buffer para a GPU.
