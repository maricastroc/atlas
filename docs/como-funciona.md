# Como o Atlas funciona

Este documento explica o que o Atlas faz, da coleta até a tela, para quem quer entender o projeto e não só acompanhar os resultados. Ele descreve o sistema como está no fim da onda 1 da revisão, em 30/11/2026. O diagnóstico está em [revisao/diagnostico.md](revisao/diagnostico.md) e o plano em [revisao/plano.md](revisao/plano.md). Os itens N, R e O citados aqui são os do diagnóstico.

Os processos entram neste documento um de cada vez. Cada processo revisto ganha uma ficha com as mesmas oito partes: a pergunta, os dados, o método, como funciona com um exemplo, os parâmetros, os limites, a validação e o código. Os processos que ainda não passaram pela revisão ficam descritos no estado atual, com o que falta.

## O caminho em uma figura

```
 USGS (GeoJSON)  EMSC (FDSN JSON)          fontes externas, ao vivo
        │              │
        ▼              ▼
  [1] coleta: feeds a cada 1 e 15 min, revisões a cada hora,
      resposta crua gravada em disco antes de tudo
        │
  [2] normalização: cada fonte vira o mesmo formato de observação
        │
  [3] catálogo com revisões no Postgres (a projeção das capturas)
        │
  [4] fusão: registros do mesmo tremor viram um evento
        │
  [5] agrupamento: tremor principal e réplicas (Gardner e Knopoff)
        │
  [6] detecção: decide o que é um momento e o que entra no destaque
        │
  [7] ciclo de vida: identidade, congelamento e retirada dos momentos
        │
  [8] texto: fatos com base declarada, gravados com versão
        │
  [9] API do motor (127.0.0.1:4310)  ──►  proxy do Next  ──►  tela

  Catálogo histórico do USGS (1900 a 31/10/2026) ──► [4] a [8] com o mesmo código
                                                ──► Arquivo (17.868 momentos)
  GeoNames, Natural Earth, PB2002               ──► [6] e [8], baixados uma vez
  CelesTrak, Black Marble, GIBS                 ──► só a imagem do globo
```

Tudo entre [2] e [8] é código puro, sem relógio, rede ou banco. Recebe dados e um instante de referência e devolve sempre o mesmo resultado. É essa propriedade que permite refazer o banco a partir das capturas e testar o método com casos conhecidos.

## 1. O que vem de fora

| Fonte | O que traz | Como chega | Onde fica | Base |
|---|---|---|---|---|
| USGS, feeds `all_hour` e `all_day` | Tremores do mundo todo: hora, posição, profundidade, magnitude, revisão, relatos de quem sentiu, alerta PAGER, significância, indicador de tsunami | Busca a cada 1 e 15 min | `var/captures/` e tabela `observation` | Observado |
| USGS, consulta FDSN `updated` | Todo tremor de magnitude 2 ou mais dos últimos 60 dias que o USGS revisou ou apagou desde a última busca | Busca a cada hora | Idem | Observado |
| EMSC, serviço FDSN | Tremores reunidos pelo centro europeu, muitos de redes locais, com a região Flinn-Engdahl | Busca a cada 1 min (última hora) e 15 min (último dia) | Idem | Observado |
| Catálogo histórico do USGS (ComCat) | Tremores de magnitude 6,5 ou mais de 1900 a 1972, e de 4,5 ou mais de 1973 a 28/11/2026 | Baixado uma vez pelos scripts | `fixtures/usgs/history.json.gz` e `seismicity-m45-1973-2026.json` | Observado |
| GeoNames `cities15000` | Cidades com 15 mil habitantes ou mais: posição, população, fuso, estado. Sem bairros nem lugares abandonados | Baixado uma vez | `fixtures/geonames/cities15000.json` | Observado |
| Natural Earth 5.1.2 | Mares e oceanos com nome, e contorno dos países | Baixado uma vez | `fixtures/naturalearth/` | Observado |
| PB2002 (Bird, 2003) | Fronteiras entre placas e o tipo de cada trecho | Baixado uma vez, versão fixada por commit | `fixtures/pb2002/plates.json.gz` | Observado (modelo publicado) |
| CelesTrak | Elementos orbitais da Estação Espacial (formato OMM) | Baixado uma vez | `apps/web/public/fixtures/iss-25544.omm.json` | Observado |
| NASA Black Marble 2016 | Luzes das cidades à noite | Baixado uma vez | `apps/web/public/fixtures/black-marble-*` | Observado |
| NASA GIBS, Blue Marble | Imagem de dia com relevo e batimetria | Direto do GIBS pelo navegador | Não fica no projeto (pendente: cópia no R2) | Composição, declarada |
| EarthScope | Lista de estações sismológicas em 01/01/2024 | Baixado uma vez | `apps/web/public/fixtures/stations-2024-01-01.txt` | Observado |
| ICU no Node e no navegador | Nomes de países em português e fusos horários históricos (tzdb) | Vem com o runtime, Node fixado em `.nvmrc` | Não há arquivo | Referência |

Os scripts que baixam e preparam os arquivos fixos são `scripts/fixtures.ts`, `scripts/seismicity.ts` e `scripts/context-data.ts`. Cada arquivo guarda a fonte, a licença e a data em que foi obtido.

## 2. O que o Atlas produz

Tudo nesta tabela é calculado pelo Atlas, de forma determinística, a partir das fontes acima.

| Produto | Base que a tela mostra | Onde | Situação |
|---|---|---|---|
| Observação normalizada e catálogo com revisões | Observado | `packages/domain/src/normalize/`, `catalog.ts` | Revisto na onda 1 (4.1) |
| Evento fundido | Observado | `packages/domain/src/event.ts` | Revisto na onda 1 (4.2) |
| Momento, identidade e estágio | Calculado | `packages/domain/src/lifecycle.ts`, `apps/engine/src/detection.ts` | Revisto na onda 1 (4.3) |
| Texto do momento, gravado com versão | Cada frase leva as bases dos seus fatos | `packages/domain/src/describe/describe.ts` | Revisto na onda 1 (4.4) |
| Agrupamento em réplicas | Calculado | `packages/domain/src/cluster.ts` | Onda 2, processo 2.1 (5.1) |
| Raridade e histórico do lugar | Calculado | `context.ts`, `describe/history.ts` | Regras de cobertura na onda 1, conta única no processo 2.2 (5.2) |
| Destaque e pontuação | Calculado | `packages/domain/src/detect.ts` | Onda 2, processo 2.3 (5.3) |
| Lugar e distâncias | Calculado | `describe/place.ts`, `geodata.ts` | Onda 2, processo 2.4 (5.4) |
| Contexto de placas, só tremores rasos | Calculado | `describe/plates.ts` | Forma reduzida na onda 1, validação no processo 2.5 (5.5) |
| Frente das ondas P e S | Reconstrução aproximada | `packages/core/src/waves.ts` | Etapa 5 (5.6) |
| Posição da Estação Espacial | Calculado | `packages/core/src/orbit.ts` | Sem mudança (5.7) |
| Arquivo | Calculado | `apps/engine/src/archive.ts` | Revisto na onda 1 (5.8) |

## 3. Versões dos métodos

Cada processo tem um número de versão em `packages/domain/src/versions.ts`. O texto gravado de cada momento guarda as versões de que dependeu, o resumo dos dados de contexto e a versão do Node, do ICU e da base de fusos. Quando uma versão muda, o motor gera o texto de novo na rodada seguinte.

| Processo | Versão | O que mudou |
|---|---|---|
| Fusão | 2 | Tolerância de magnitude maior quando os registros coincidem em tempo e lugar. Duplicatas do próprio USGS entre redes, pelo campo `ids` e pela mesma regra |
| Detecção | 2 | Enxames fora da publicação. Cidades sem bairros na conta de exposição |
| Ciclo de vida | 2 | Congelamento depois de 3 dias, momentos retirados com referência, ids sem repetição, janela que carrega os momentos em andamento |
| Texto | 2 | Sem Sol e sem população. Data sempre com o ano. Três nomes de relógio. Placas só para tremores rasos. Histórico com regras de cobertura. Réplicas com a magnitude mínima contada |

A versão 1 de cada processo é a descrita no diagnóstico.

## 4. Processos revistos

### 4.1 Coleta e revisões

**A pergunta.** O que as fontes disseram, e quando? É a base de todo o resto. Se uma revisão do USGS não chega, o Atlas continua mostrando uma magnitude que a própria fonte já corrigiu.

**Os dados.**
- USGS: dois feeds de resumo (`all_hour`, `all_day`) e a consulta FDSN do serviço de eventos com `updatedafter`, que devolve os tremores revisados ou apagados depois de um instante. Documentação conferida em 30/11/2026 em earthquake.usgs.gov/fdsnws/event/1: `starttime` tem padrão de 30 dias atrás, `includedeleted` funciona em GeoJSON, e mais de 20 mil resultados dão erro 400.
- EMSC: o serviço FDSN, com a última hora e o último dia.

**O método.** Captura crua antes de qualquer interpretação, e o banco como projeção das capturas. Uma versão de um tremor só substitui a anterior se a fonte disser que ela é mais recente, pelo campo de atualização da própria fonte, nunca pela ordem de chegada.

**Como funciona.**
1. O coletor busca cinco endereços, cada um no seu ritmo (`endpoints.ts`).
2. A resposta vai inteira para `var/captures/AAAA-MM-DD/`, comprimida, com uma linha no `index.jsonl` do dia. Resposta igual à anterior do mesmo endereço não é gravada de novo.
3. Só então ela entra no banco, numa transação: a captura, as observações tocadas e as revisões com a lista dos campos que mudaram.
4. Se o banco falha, a captura fica numa fila na ordem em que chegou. A cada nova busca, o coletor tenta aplicar a fila de novo, sempre na mesma ordem. Se o processo cai, na partida seguinte ele aplica o que está em disco e não chegou ao banco.
5. A consulta de revisões pede tudo o que mudou desde a última resposta boa, menos 10 minutos de folga. Na primeira vez, as últimas 3 horas. Nunca mais de 7 dias.

Um exemplo, para ilustrar: um tremor de 4,8 no Pacífico entra às 10h00 pelo feed da hora, ainda preliminar. Dois dias depois o USGS revisa para 5,1. O feed do dia já não o lista, mas a consulta de revisões da hora seguinte o traz, e o catálogo abre a revisão 2 com os campos `magnitude` e `review`. No mês de teste, 254 dos 428 tremores de 4,5 ou mais do USGS foram revisados depois de 24 horas.

Um tremor que o USGS apaga volta como uma revisão com o tipo `deleted`, que deixa de ser terremoto. Some da fusão e de qualquer momento.

**Os parâmetros.**

| Parâmetro | Valor | Por quê |
|---|---|---|
| Feeds da hora | 1 min | É o cache que o USGS e o EMSC declaram. Buscar mais rápido não traz dado novo |
| Feeds do dia | 15 min | Idem, e pega correções das primeiras horas |
| Revisões | 1 h | O diagnóstico propôs de 1 a 3 horas. Uma hora mantém a resposta pequena |
| Folga | 10 min | Cobre relógios desencontrados entre o motor e o USGS |
| Magnitude mínima nas revisões | 2 | Meio ponto abaixo do piso do agrupamento, para pegar quem é revisado de 2,4 para 2,6 |
| Eventos desde | 60 dias | Cobre a janela da detecção (37 dias) com folga |
| Volta máxima | 7 dias | Depois de uma parada longa, evita uma resposta acima do limite de 20 mil |

**Os limites.** Revisões de tremores com mais de 60 dias não chegam ao ao vivo, e um momento congelado só acompanha a revisão do tremor principal (4.3). Uma parada de mais de 7 dias perde as revisões do meio. O EMSC não diz se um registro foi revisado, então tudo dele fica como preliminar.

**A validação.**
- `pnpm engine verify` refaz tudo a partir das capturas e compara com o banco em três resumos: catálogo, lista de capturas e lista de revisões. Em 30/11: 20.530 eventos, 28 capturas e 20.533 revisões, os três iguais.
- Testes: a fila mantém a ordem com o banco fora do ar e aplica tudo quando ele volta (`apps/engine/test/recorder.test.ts`); o endereço de revisões pede o intervalo certo; um tremor apagado vira revisão; o replay dá o mesmo catálogo duas vezes (`packages/domain/test/domain.test.ts`).

**O código.** `apps/engine/src/endpoints.ts`, `collect.ts`, `recorder.ts`, `pipeline.ts`, `replay.ts` e `db.ts`; `packages/domain/src/normalize/` e `catalog.ts`.

### 4.2 Fusão de fontes

**A pergunta.** Estes dois registros são o mesmo tremor? Sem essa resposta, um tremor conta duas vezes nas réplicas, e um momento pode nascer de um registro duplicado.

**Os dados.** As observações do USGS e do EMSC, com hora, posição, magnitude, tipo de magnitude, rede de origem e, no USGS, a lista de identificadores associados (`ids`).

**O método.** Associação por proximidade em tempo, espaço e magnitude, com a tolerância de magnitude dependendo de quão bem os registros coincidem. É a regra usada pelos centros que juntam catálogos de várias agências.

**Como funciona.**
1. Registros do USGS que outro registro do USGS mais novo lista em `ids` saem. Eram versões antigas do mesmo tremor, antes de o USGS associá-las.
2. Registros do USGS de redes diferentes, a até 10 s e 40 km e com até 1 ponto de magnitude de diferença, viram um só. Fica o da rede nacional (`us`), depois o revisado, depois o mais recente.
3. Cada registro do USGS procura o registro do EMSC mais próximo a até 60 s e 100 km. A diferença de magnitude aceita é de 0,5, ou de 1 quando os dois estão a até 10 s e 40 km.
4. O evento fundido usa os números do USGS e guarda a lista de todos os registros que o formam.

Exemplo: em novembro, a rede regional do Alasca registrou um 4,5 (`aka2026vpcige`, magnitude local ML) e a rede nacional registrou o mesmo tremor como 4,5 (`us7000tuk4`, mb), 4,8 s e 27 km depois. Antes eram dois eventos. Agora são um, com o identificador da rede nacional. Outro caso, perto de Aíyira, na Grécia: o USGS deu mb 4,3 e a rede local, pelo EMSC, deu ML 3,7, com 1,2 s de diferença. Os 0,6 de magnitude passavam do limite. Agora, como os dois coincidem em tempo e lugar, viram um.

**Os parâmetros.**

| Parâmetro | Valor | Por quê |
|---|---|---|
| Janela geral | 60 s, 100 km, 0,5 de magnitude | Erros típicos de localização preliminar entre agências |
| Janela estreita | 10 s, 40 km, 1 de magnitude | Coincidindo tanto, a magnitude não serve para separar. Tipos diferentes (mb, ML, Mw) chegam a diferir quase um ponto para o mesmo tremor |
| Preferência | Rede nacional, revisado, mais recente | O USGS faz o mesmo ao escolher o registro preferido |

**Os limites.** Dois tremores reais a menos de 10 s e 40 km um do outro viram um. Acontece no começo de sequências fortes, e o tremor menor some da contagem. Registros do mesmo tremor a mais de 100 km um do outro continuam separados, o que acontece no mar, longe das redes.

**A validação.**
- No mês de teste: de 18.010 para 17.981 eventos. São 23 pares USGS e EMSC que antes ficavam separados e 6 duplicatas do próprio USGS. Dos pares próximos de magnitude 4 ou mais que não se juntavam, sobrou um, a 50 km.
- Testes: o tremor do meio do Atlântico nas duas fontes vira um; nenhum registro se perde ou se repete na fusão (`packages/domain/test/detect.test.ts`).

**O código.** `fuseObservations`, `supersededUsgs` e `FUSION` em `packages/domain/src/event.ts`.

### 4.3 Ciclo de vida e identidade dos momentos

**A pergunta.** Este momento é o mesmo que estava aqui antes? Ele ainda pode mudar? Um link compartilhado precisa abrir sempre a mesma coisa, e um momento encerrado não pode virar outro sem aviso.

**Os dados.** Os momentos já gravados, com as observações de cada um, e os momentos que a detecção encontra a cada rodada.

**O método.** Reconciliação por identidade: o momento antigo cujo tremor principal está no grupo novo continua sendo ele. Se nenhum tiver o tremor principal no grupo, vale o que tem mais observações em comum. Momentos que ficam sem par são retirados, e a retirada aponta para quem ficou com os tremores. Momentos parados há 3 dias congelam.

**Como funciona.**
1. **Estágios.** Candidato (uma fonte só, preliminar), confirmado, em andamento (grupo com tremor nas últimas 48 h), encerrado, revisado (mudou depois de encerrado) e retirado.
2. **Congelamento.** Um momento encerrado, revisado ou retirado, sem tremor novo há mais de 3 dias, congela. O grupo e o tipo não mudam mais. Seus tremores saem da detecção, então não podem ser reagrupados.
3. **Revisão de um congelado.** Se a fonte revisa o tremor principal, o momento acompanha a magnitude, a posição e a profundidade, e passa a revisado.
4. **Janela.** A detecção olha os últimos 37 dias e também todos os tremores dos momentos que ainda não congelaram, mesmo mais antigos. Assim uma sequência longa não perde o tremor principal quando ele sai da janela. Um grupo novo que começa nos 2 primeiros dias da janela, sem par entre os momentos guardados, é ignorado, porque é a ponta de algo que começou antes.
5. **Identificador.** Um momento novo recebe o identificador do tremor principal. Se ele já pertence a outro momento, guardado ou desta rodada, ganha um sufixo (`usgs:us7000abcd-2`).
6. **Retirada.** Quando dois notáveis se juntam numa sequência, o mais fraco é retirado com `replacedBy` apontando para a sequência. Quem abre o link antigo recebe a sequência.
7. **Gravação.** Só vai para o banco o que mudou. Cada mudança do momento abre uma revisão em `moment_revision`.

Um exemplo, para ilustrar: no dia 28, um 4,6 isolado vira notável. No dia 29, um 5,4 a 20 km faz dele uma réplica. A sequência nova fica com o identificador do 5,4, e o notável do dia 28 passa a retirado, apontando para ela. No dia 4, sem tremor novo desde o dia 30, a sequência congela.

**Os parâmetros.**

| Parâmetro | Valor | Por quê |
|---|---|---|
| Congelamento | 3 dias sem tremor | Proposto no diagnóstico (N9). Depois de três dias calmos, a chance de o grupo mudar de natureza é pequena, e o momento já foi lido |
| Janela | 37 dias | Cobre os 30 dias da lista de revisão e uma semana de folga |
| Borda da janela | 2 dias | Mais que o tempo típico entre um principal e as primeiras réplicas |
| Em andamento | 48 h | Sem tremor por dois dias, a sequência é considerada encerrada |

**Os limites.** Uma réplica grande meses depois de o momento congelar vira um momento novo, e não uma revisão do antigo. O agrupamento ainda encadeia janelas (N1), então um momento ativo pode crescer demais antes de congelar. Isso é o processo 2.1.

**A validação.**
- Testes (`packages/domain/test/detect.test.ts`): divisão de um grupo sem identificador repetido; fusão de dois notáveis com retirada e referência; nenhum reaproveitamento do identificador de um congelado; congelamento depois de 3 dias, mas não para um momento em andamento; revisão do tremor principal de um congelado. Uma simulação roda a detecção a cada 2 dias ao longo do mês de teste e confere que nenhum identificador se repete em nenhuma rodada.
- No banco local: duas rodadas seguidas da detecção não gravam nada, como deve ser quando nada mudou. A primeira rodada com o código novo retirou 8 momentos antigos, os enxames que deixaram de ser publicados.

**O código.** `reconcile`, `refreshFrozen`, `isFrozen` e `LIFECYCLE` em `packages/domain/src/lifecycle.ts`; `planDetection` e `runDetection` em `apps/engine/src/detection.ts`; a leitura de retirados em `apps/engine/src/http.ts`.

### 4.4 Texto com base declarada e versão

**A pergunta.** O que dá para dizer sobre este tremor, com certeza, para quem não é especialista? E, depois de dito, dá para saber de onde cada frase veio?

**Os dados.** O momento e os seus tremores, as cidades do GeoNames, os mares e países do Natural Earth, as placas do PB2002 e o catálogo histórico do USGS.

**O método.** Texto montado só a partir de fatos. Cada fato tem base (observado, calculado ou aproximado), rótulo, texto de exibição e o detalhe de onde veio. As frases usam apenas o texto de exibição dos fatos. O texto é gerado quando a detecção grava o momento e fica guardado com as versões de que dependeu.

**Como funciona.**
1. A abertura diz a data, sempre com o ano, e a hora local da cidade de referência. No mar, longe de cidades, não há hora local e a hora vai em UTC.
2. O primeiro parágrafo diz quem registrou, a magnitude, a profundidade, a classe de profundidade e o lugar.
3. Numa sequência, as réplicas são contadas a partir de uma magnitude mínima, escrita no texto: 2,5 no ao vivo, 4,5 no Arquivo depois de 1973 e 6,5 antes. A energia em relação à maior réplica só aparece quando é pelo menos o dobro, e fica marcada como aproximada quando as duas magnitudes são de tipos diferentes.
4. O histórico segue as regras de cobertura (5.2).
5. As placas só aparecem para tremores rasos (5.5).
6. Os relatos de quem sentiu aparecem quando existem. A ausência de relatos nunca vira "ninguém sentiu".
7. O texto gravado leva `made`: as versões dos métodos, o resumo dos arquivos de contexto, a versão do Node, do ICU e da base de fusos, e a revisão do momento. Momentos ativos são descritos de novo a cada rodada, para pegar relatos novos. Os congelados só quando uma versão muda.

Exemplo, Noto, 1/1/2024, no Arquivo. Antes, a abertura era "16h10 no horário local. O Sol estava baixo, a 5° do horizonte. Ele se pôs 33 minutos depois." Agora é "Segunda-feira, 1 de janeiro de 2024, às 16h10, hora local." O parágrafo das réplicas passou de "Foram registradas 85 réplicas" para "As fontes registraram 85 réplicas de magnitude 4,5 ou mais", porque o catálogo histórico usado pelo Arquivo só guarda tremores de 4,5 ou mais desde 1973.

**Os parâmetros.** O que o texto diz e de onde vem:

| O que o texto diz | Base | De onde vem |
|---|---|---|
| Magnitude, profundidade, réplicas, relatos de quem sentiu, indicador de tsunami | Observado | USGS e EMSC |
| Lugar e distância até a cidade de referência | Calculado | GeoNames, países e mares do Natural Earth |
| Data e hora local | Calculado | Fuso da cidade de referência, pela base de fusos do runtime |
| Histórico do lugar | Calculado | Catálogo do USGS, só nos anos em que ele é completo |
| Fronteira de placas, para tremores rasos | Calculado | PB2002 |
| Energia entre o principal e a maior réplica | Calculado, ou aproximado entre tipos de magnitude | Relação entre magnitude e energia |

**Os limites.** O lugar ainda escolhe a cidade mais próxima, e não a mais conhecida, e chama de "Oceano Pacífico" tremores a 100 km da costa do Japão (processo 2.4). Os títulos ainda são mecânicos (onda 3). As réplicas do ao vivo ainda dependem do agrupamento atual (processo 2.1).

**A validação.**
- Testes (`packages/domain/test/describe.test.ts`): todo número do texto existe nos fatos; todo fato e parágrafo tem base; nenhum travessão; nada de população ou de Sol; placas só em tremores rasos; "desde 1900" só para magnitude 7 ou mais; "tão forte quanto este" só a partir de 4,5; toda abertura com o ano.
- Na API local: os textos de Valdivia 1960, Alasca 1964, Tōhoku 2011, Panamá e Yukon foram lidos um a um depois da mudança.

**O código.** `describeMoment` em `packages/domain/src/describe/describe.ts`, `format.ts` e `history.ts`; `describeWith` e `isCurrent` em `apps/engine/src/detection.ts`; a coluna `description` em `apps/engine/migrations/0004_descriptions.sql`.

## 5. Processos no estado atual

Estes processos ainda não passaram pela revisão um a um. A descrição é do que roda hoje.

### 5.1 Agrupamento em réplicas

`clusterEvents` (`cluster.ts`) usa as janelas de Gardner e Knopoff (1974), na forma publicada por van Stiphout e outros (2012): distância L = 10^(0,1238·M + 0,983) km, cerca de 42 km para M5 e 129 km para M9; tempo T = 10^(0,032·M + 2,7389) dias para M ≥ 6,5 e 10^(0,5409·M − 0,547) dias abaixo disso. Só entram tremores de 2,5 ou mais, e antes do principal só os 14 dias anteriores.

**O que falta (processo 2.1).** A implementação encadeia as janelas, e em regiões muito ativas junta anos de atividade num grupo só: o momento de Tōhoku vai de 2008 a 2026 e conta 5.007 réplicas (N1). A proposta é a janela clássica sem encadeamento, com o comprimento da ruptura para M7,5 ou mais, e uma magnitude mínima fixa para contar (N2).

### 5.2 Raridade e histórico do lugar

**Raridade, usada na pontuação.** `annualRate` (`context.ts`) conta os tremores de 4,5 ou mais desde 1973 num raio de 200 km e extrapola para magnitudes menores pela lei de Gutenberg e Richter com b = 1.

**Histórico, usado no texto.** `localHistory` (`describe/history.ts`) procura num raio de 300 km. Desde a onda 1, só nos anos em que o catálogo é completo para a magnitude:

| Magnitude comparada | Busca desde |
|---|---|
| 7 ou mais | 1900 |
| 5 a 6,9 | 1973 |
| 4,5 a 4,9 | 2000 |

- Abaixo de 4,5, o texto compara com 4,5: "o último de magnitude 4,5 ou mais", nunca "tão forte quanto este".
- "O mais forte" só com 0,3 de margem sobre o maior anterior. Com menos, "um dos mais fortes".
- A busca termina antes do próprio momento, no começo do grupo ou 14 dias antes do principal, o que vier depois.
- Um tremor antigo demais para a regra, como um 6,7 de 1950, fica sem frase de histórico.

**O que falta (processo 2.2).** Raridade e histórico viram uma conta só, ancorada na magnitude completa, para não se contradizerem (R7).

### 5.3 Destaque e pontuação

`notableReasons` (`detect.ts`) dá três motivos a um tremor isolado: forte (M ≥ 6), raro (período de retorno de 5 anos ou mais) e perto de muita gente (M ≥ 4,5 e 500 mil pessoas no raio). A pontuação é intensidade × (0,3 + 0,7 · raridade) × (0,3 + 0,7 · exposição) × confiança. O destaque aceita até 4 notáveis e 2 sequências por dia UTC, com pontuação de pelo menos 0,05. A exposição usa a soma das cidades no raio, só por dentro, sem aparecer no texto.

**O que falta (processo 2.3).** Motivos por impacto observado (significância, relatos e PAGER), e a troca da soma de população por um sinal interno mais simples, a maior cidade por perto (R6 e decisão B do plano). No mês de teste, com o código da onda 1: 41 momentos publicáveis, 37 no destaque, 1,2 por dia.

### 5.4 Lugar e distâncias

`describePlace` (`describe/place.ts`) usa a cidade de 15 mil habitantes ou mais mais próxima, no mesmo país do epicentro, com rumo em 16 direções e distância. No mar, o nome do mar ou oceano do Natural Earth. Desde a onda 1, o arquivo de cidades não tem bairros, distritos nem lugares abandonados: Bucareste num raio de 20 km caiu de 3,8 milhões de pessoas para 2 milhões.

**O que falta (processo 2.4).** Cidade de referência pela importância e não só pela proximidade (São Francisco 1906 ainda sai "perto de Parkside"), e nome do lugar no mar pela região Flinn-Engdahl (R1 e R2).

### 5.5 Contexto de placas

Desde a onda 1, só para tremores rasos, a menos de 70 km de profundidade, e só quando há uma fronteira do PB2002 a até 150 km. O texto diz o tipo do trecho (dorsal, falha transformante, subducção e outros). A partir de 70 km, o texto diz só a classe de profundidade, porque quase todos esses tremores acontecem dentro da placa que afundou no manto, e a fronteira da superfície não os explica. A frase "no interior da placa" saiu.

**O que falta (processo 2.5).** Validar com casos conhecidos e medir a que distância de uma fronteira a frase "no interior da placa" pode voltar sem chamar de interior faixas largas de colisão, como o Tibete.

### 5.6 Ondas P e S na reconstituição

`waveFrontDegrees` (`packages/core/src/waves.ts`) interpola uma tabela de tempos de percurso das ondas P e S para uma fonte na superfície. A tabela foi escrita de memória a partir do iasp91 e está marcada como aproximada. A profundidade não é considerada. A origem de uma tabela citável é decisão da etapa 5 (R11). As duas legendas erradas da reconstituição foram corrigidas na onda 1.

### 5.7 Estação Espacial

`orbit.ts` propaga a órbita pelo modelo SGP4 do `satellite.js`. O ponto e o rótulo somem juntos quando os elementos têm mais de 14 dias.

### 5.8 Arquivo

`pnpm engine archive` roda a detecção sobre o catálogo histórico até o primeiro tremor do ao vivo (31/10/2026). São 17.868 momentos, todos encerrados, com o texto gerado e gravado na hora. O identificador é a data em UTC (`a-AAAAMMDDHHMM`). Quando dois momentos caem no mesmo minuto, todos os desse minuto ganham a posição no nome (`-38n142e`), então o identificador não depende da ordem. Antes de 1973 só existem tremores de 6,5 ou mais, e o texto conta as réplicas a partir daí.

## 6. Adiado

Estes processos existem no código, com os testes rodando, mas não aparecem para quem usa. Nada foi apagado.

| Processo | Por que saiu | O que falta para voltar | Onde está |
|---|---|---|---|
| Enxames | Dos 3 que entraram no destaque em novembro, um era a atividade normal de uma placa a 175 a 250 km sob a Argentina, e os outros dois não foram conferidos | Só tremores rasos, taxa de fundo sem réplicas e casos conferidos (R8). A detecção continua classificando, e a lista de revisão mostra os candidatos à parte | `classifyCluster`, `strongestBurst` e `RULES.publishSwarms` em `detect.ts` |
| População e raio de percepção | Inflava com bairros, zerava com a profundidade e usava a população de hoje em 1906 (N3, N6) | Fonte de população com data (GHS-POP) e uma equação de intensidade (R10) | `feltRadiusKm` e `exposedPopulation` em `context.ts` |
| Luz no epicentro | A altura do Sol em graus e os minutos até o pôr do Sol não ajudavam quem lê (R4) | Uma regra de quando a luz é o fato mais interessante, como um tremor no amanhecer | `localLight` em `describe/light.ts` |
| "No interior da placa" | Chamaria de interior regiões de colisão larga | A distância medida no processo 2.5 | `tectonicSetting` em `describe/plates.ts` |
| Ondas com profundidade | A tabela atual não considera a profundidade | Uma tabela citável, na etapa 5 | `packages/core/src/waves.ts` |

O Sol continua desenhando o dia e a noite no globo. Sai só do texto.

## 7. Bibliotecas e código próprio

| Parte | Vem de biblioteca | Feito para o Atlas |
|---|---|---|
| Globo e mapa | MapLibre GL JS 6 desenha o globo, as imagens e a câmera | Tratamentos Vigília e Prancha e a mistura entre eles (`engines/maplibre/looks.ts`, `style.ts`) |
| Camadas sobre o globo | deck.gl 9.4 e luma.gl desenham pontos e linhas | Noite com luzes das cidades, atmosfera e linhas das trilhas, como shaders próprios (`night-layer.ts`, `atmosphere-layer.ts`) |
| Sol e órbita | `satellite.js` dá a posição do Sol e o SGP4 | Altura do Sol em cada ponto, terminador, trilha da Estação (`packages/core/src/sun.ts`, `terminator.ts`, `orbit.ts`) |
| Câmera | MapLibre move a câmera | Voos em arco de grande círculo, deriva, enquadramentos por cena (`packages/core/src/camera.ts`, `apps/web/src/estudo/director.ts`) |
| Banco | Postgres com PostGIS, pelo driver `pg` | Esquema, migrações, travas, consultas (`apps/engine/src/db.ts`, `migrations/`) |
| Servidor da API | `node:http` | Rotas, validação de parâmetros, cache e chave compartilhada (`apps/engine/src/http.ts`) |
| Site | Next.js 16 e React 19 | Telas, eixo de luz, cartões, Prancha, Arquivo (`apps/web/src/vigilia/`) |
| Texto e datas | `Intl` do runtime formata números, datas, fusos e nomes de países | Todas as frases, a escolha de fatos e o vocabulário (`describe/`) |
| Sismologia | Nenhuma | Fusão, agrupamento, raridade, destaque, histórico, placas, ondas |

O método sismológico inteiro é código do Atlas. Foi uma escolha: cada regra fica legível e testável, e a base de cada número fica declarada.

## 8. Os dados pelo caminho, com os arquivos

1. **Coleta.** `apps/engine/src/collect.ts` chama `endpoints.ts`, grava com `recorder.ts` e aplica com `pipeline.ts`, na ordem em que as capturas chegaram.
2. **Normalização.** `pipeline.ts` usa `packages/domain/src/normalize/` e `catalog.ts` (`applyBatch`) e salva em `observation` e `observation_revision` (`apps/engine/migrations/0001_observations.sql`).
3. **Detecção e ciclo de vida.** A cada 5 minutos, `runDetection` (`detection.ts`) lê os momentos guardados, separa os congelados, lê 37 dias de tremores mais os dos momentos ativos, chama `detect` (`detect.ts`) e `reconcile` (`lifecycle.ts`), e grava só o que mudou em `moment` e `moment_revision` (`migrations/0002_moments.sql`).
4. **Texto.** Na mesma rodada, `describeWith` gera o texto de cada momento ativo e o grava na coluna `description` com as versões (`migrations/0004_descriptions.sql`).
5. **API.** `http.ts` lê o texto gravado e responde `/now` (tremores das últimas 27 horas, momentos do dia e o "neste dia" do calendário de quem pede), `/moments`, `/moments/:id`, `/archive/points` e `/archive/list`.
6. **Proxy.** O site não fala direto com o motor: `apps/web/src/app/api/motor/[...path]/route.ts` repassa só as rotas permitidas, com a chave `ENGINE_SECRET` quando ela existe.
7. **Tela.** `apps/web/src/vigilia/Vigilia.tsx` desenha o globo sem esperar o motor, lê `/now` a cada 60 s, desenha os tremores e os momentos no globo (`engines/maplibre/engine.ts`) e no eixo de luz (`estudo/ui/LightAxis.tsx`), e abre cartões, Prancha, reconstituição e Arquivo (`vigilia/ui/Panels.tsx`, `DecadeAxis.tsx`). O endereço acompanha o momento aberto (`?momento=`). As páginas de leitura ficam em `apps/web/src/app/momentos/` e `app/fichas/`.

## 9. Reprodutibilidade

- **Igual para os mesmos dados:** normalização, catálogo, fusão, agrupamento, detecção, ciclo de vida, texto e Arquivo são funções puras. As ordenações têm desempate pelo identificador, e as comparações com o banco usam uma forma canônica do JSON.
- **O texto não depende do dia em que é lido:** a data sai sempre com o ano, e o "há quanto tempo" fica só na tela.
- **Prova:** `pnpm engine verify` compara o banco com a reconstrução a partir das capturas em três resumos: catálogo, capturas e revisões.
- **Ambiente:** o Node fica fixado em `.nvmrc` (22.22.3, ICU 78.3, fusos 2026a). O texto gravado guarda a versão usada, então uma troca de Node aparece como mudança de versão, e não como mudança silenciosa.
- **Um escritor por vez:** `collect`, `detect`, `backfill` e `rebuild` seguram uma trava no Postgres. `report` só lê. `rebuild` refaz as observações sem tocar nos momentos.

## 10. Glossário curto

- **Magnitude:** medida da energia liberada, em escala logarítmica. Um ponto a mais é cerca de 32 vezes mais energia.
- **Tipos de magnitude:** mb, ML, Mw e outros medem a mesma coisa por ondas diferentes e podem diferir quase um ponto para o mesmo tremor.
- **Réplica:** tremor menor que vem depois de um principal, na mesma área.
- **Enxame:** muitos tremores parecidos, sem um principal.
- **Período de retorno:** tempo médio entre tremores daquele tamanho ou maiores, naquela área.
- **Completude do catálogo:** a menor magnitude a partir da qual o catálogo registra todos os tremores. Muda com o lugar e com a época.
- **Lei de Gutenberg e Richter:** para cada tremor de magnitude M há cerca de dez de magnitude M − 1.
- **Lei de Båth:** a maior réplica costuma ser cerca de 1,2 ponto menor que o principal.
- **Flinn-Engdahl:** divisão do mundo em 757 regiões com nome, usada pelos centros sismológicos.
- **PAGER:** sistema do USGS que estima impacto e dá um alerta verde, amarelo, laranja ou vermelho.
- **DYFI ("Did You Feel It?"):** formulário do USGS em que as pessoas contam se sentiram um tremor.
- **Congelado:** momento parado há mais de 3 dias, que não muda mais de grupo nem de tipo.
- **Retirado:** momento que deixou de existir porque outro ficou com os tremores dele.
