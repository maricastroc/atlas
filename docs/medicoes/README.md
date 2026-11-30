# Protocolo de medição

> O Cesium foi removido do repositório depois desta fase. O código da comparação está no commit `035bef6`. Para repetir as medições do Cesium, volte a esse commit.

Este documento diz como cada número do relatório da fase 0 foi produzido e como repetir.

## O que é igual entre os dois motores

| Item | Valor |
|---|---|
| Dados | Mesmos arquivos: terremotos do USGS salvos em `fixtures/usgs/all_day.geojson` (336 eventos, gerado em 29/11/2026 17:14 UTC), elementos orbitais da Estação Espacial em `fixtures/celestrak/iss-25544.omm.json` (época 28/11/2026 21:05 UTC), Black Marble 2016 em 8192 × 4096 (computador) ou 4096 × 2048 (tela de toque) |
| Relevo do dia | Natural Earth sombreado, tiles do OpenFreeMap até o nível 6 |
| Trilhas sintéticas | Mesmo gerador com semente 1: 61 pontos por trilha, um a cada 120 s, 250 m/s, trilha visível de 1200 s (20 min). Nos dois motores, linhas de 1 pixel com fade calculado na GPU, mais um ponto por trilha atualizado a cada quadro |
| Relógio | Começa em 29/11/2026 17:15 UTC e corre 60 vezes mais rápido durante a medição (600 vezes na sessão longa) |
| Câmera | Roteiro de 60 s em `packages/core/src/scenarios.ts` (`TOUR`), com seis pontos de parada; cada motor converte a mesma pose (alvo, distância, rumo, inclinação) |
| Campo de visão | 36,87° na vertical nos dois |
| Resolução | Mesma razão de pixels do aparelho (2 no MacBook), sem antisserrilhamento (MSAA desligado nos dois) |
| Build | Produção (`next build` e `next start`) |

## Cenários

| Id | O que tem | Duração |
|---|---|---|
| `scene` | Globo, dia e noite, luzes, Estação Espacial, terremotos | 5 s de aquecimento parado e 60 s de roteiro |
| `load-10k` | Cena base mais 10 mil trilhas sintéticas com ponto na frente | igual |
| `load-50k` | Cena base mais 50 mil trilhas | igual |
| `soak` | 10 mil trilhas, roteiro repetido, relógio a 600× | 20 min, amostra a cada 10 s |

## O que é medido

- Quadros por segundo: média e mediana, a partir do intervalo entre chamadas de `requestAnimationFrame`.
- Tempo de quadro nos percentis 50, 90, 95 e 99, e quantos quadros passaram de 16,7, 33,3, 50 e 100 ms.
- Primeiro quadro: do início da navegação até o primeiro quadro desenhado pelo motor (inclui baixar o JavaScript, os dados e a imagem das luzes).
- Cena pronta: até todos os tiles visíveis carregados.
- Memória: heap JavaScript (`performance.memory`, só no Chrome) e memória residente dos processos de renderização e de GPU do Chrome (lida com `ps` a cada 2 s pelo executor).
- Tarefas longas (Chrome) e erros, e perda de contexto WebGL.
- Diferença entre a direção do Sol calculada pelo Atlas e a usada pelo Cesium.

## Como repetir no Chrome do computador

Em um terminal, com as fixtures baixadas (`pnpm fixtures`):

```bash
pnpm bench:serve
```

Em outro terminal, os comandos exatos das medições do relatório, nesta ordem. A 60 Hz, que é a experiência real:

```bash
node scripts/bench/run.ts --scenarios=scene,load-10k,load-50k --reps=3 --uncapped=false --cooldown=15
```

Variante com o `TripsLayer` do deck.gl:

```bash
node scripts/bench/run.ts --scenarios=load-10k,load-50k --engines=maplibre --reps=2 --uncapped=false --cooldown=15 --label=vsync-trips --query=debug=trips
```

Sem limite de quadros, para medir a folga:

```bash
node scripts/bench/run.ts --scenarios=scene,load-10k,load-50k --reps=1 --cooldown=20
```

Tamanho do que cada página baixa:

```bash
node scripts/bench/bundle.ts
```

Sessão longa:

```bash
node scripts/bench/run.ts --scenarios=soak --reps=1 --uncapped=false --cooldown=30
```

Capturas de tela e consolidação:

```bash
node scripts/bench/shot.ts
```

```bash
node scripts/bench/summarize.ts
```

Para ver onde a thread principal gasta tempo num cenário, o perfilador grava 6 s de amostras e lista as funções mais caras:

```bash
node scripts/bench/profile.ts --engine=maplibre --scenario=load-50k
```

Antes de medir, feche o que estiver pesado e confira a carga com `uptime`. Os números do relatório foram tirados com carga entre 2 e 5.

O executor abre um Chrome novo a cada execução, com perfil vazio, alterna os motores, espera alguns segundos entre execuções para o chip esfriar (`--cooldown`, 15 a 30 s; o MacBook Air não tem ventoinha), registra a carga do sistema, janela de 1280 × 760 em modo app e as flags listadas em `scripts/bench/chrome.ts`. Por padrão desliga o limite de 60 quadros por segundo (`--disable-gpu-vsync --disable-frame-rate-limit`), para que os motores possam ser comparados acima da taxa da tela. Com `--uncapped=false`, mede a experiência real, presa à taxa da tela.

## Como repetir no Safari e no celular

1. Rode `pnpm bench:serve`. Ele aceita conexões da rede local e liga a gravação com `ATLAS_BENCH_RECORD=1`.
2. Abra no navegador `http://<ip-do-computador>:3000/?bench=scene&suite=cesium:scene,maplibre:load-10k,cesium:load-10k`. A página mede o primeiro cenário, grava o resultado e abre o próximo sozinha.
3. Deixe a tela ligada e o navegador em primeiro plano, sem tocar, por uns 5 minutos. Os resultados vão para `docs/medicoes/brutas/<data>/`.

Um cenário só também funciona: `/?bench=scene` para o MapLibre ou `/cesium?bench=scene` para o Cesium.

## Gravação restrita ao ambiente local

A rota `POST /api/bench` só grava quando as três condições valem: a variável `ATLAS_BENCH_RECORD=1` está definida, a variável `VERCEL` não está, e o endereço do pedido é local ou de rede privada (localhost, 127.0.0.1, 10.x, 172.16 a 31.x, 192.168.x, `.local`). Em qualquer outro caso responde 404. O nome do arquivo é gerado pelo servidor, o corpo é limitado a 2 MB e precisa seguir o formato do resultado.
