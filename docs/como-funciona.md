# Como o Atlas funciona

Este documento explica o que o Atlas faz, da coleta até a tela, para quem quer entender o projeto e não só acompanhar os resultados. Ele descreve o sistema como está no processo 2.1 da onda 2 da revisão, em 01/12/2026. O diagnóstico está em [revisao/diagnostico.md](revisao/diagnostico.md) e o plano em [revisao/plano.md](revisao/plano.md). Os itens N, R e O citados aqui são os do diagnóstico.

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
  [5] agrupamento: tremor principal e réplicas (Gardner e Knopoff, sem encadear)
        │
  [6] detecção: decide o que é um momento e o que entra no destaque
        │
  [7] ciclo de vida: identidade, congelamento e retirada dos momentos
        │
  [8] texto: fatos com base declarada, gravados com versão
        │
  [9] API do motor (127.0.0.1:4310)  ──►  proxy do Next  ──►  tela

  Catálogo histórico do USGS (1900 a 31/10/2026) ──► [4] a [8] com o mesmo código
                                                ──► Arquivo (10.746 momentos)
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
| Catálogo histórico do USGS (ComCat) | Tremores de magnitude 6,5 ou mais de 1900 a 1972, e de 4,5 ou mais de 1973 até a última atualização, com a profundidade do foco | Atualizado todo mês pelo coletor, ou por `pnpm engine catalog` (D56) | `fixtures/usgs/history.json.gz` | Observado |
| GeoNames `cities15000` | Cidades com 15 mil habitantes ou mais: posição, população, fuso, estado. Sem bairros nem lugares abandonados, e sem uma cópia de Arifwala posta no Baluchistão (D45) | Baixado uma vez | `fixtures/geonames/cities15000.json` | Observado |
| Natural Earth 5.1.2 | Mares e oceanos com nome, e contorno dos países | Baixado uma vez | `fixtures/naturalearth/` | Observado |
| PB2002 (Bird, 2003) | Fronteiras entre placas e o tipo de cada trecho | Baixado uma vez, versão fixada por commit | `fixtures/pb2002/plates.json.gz` | Observado (modelo publicado) |
| CelesTrak | Elementos orbitais da Estação Espacial (formato OMM) | Baixado uma vez | `apps/web/public/fixtures/iss-25544.omm.json` | Observado |
| NASA Black Marble 2016 | Luzes das cidades à noite | Baixado uma vez | `apps/web/public/fixtures/black-marble-*` | Observado |
| NASA GIBS, Blue Marble | Imagem de dia com relevo e batimetria | Direto do GIBS pelo navegador | Não fica no projeto (pendente: cópia no R2) | Composição, declarada |
| Tabelas de Kennett para o ak135 (1995) | Tempo da primeira chegada das ondas P e S, de 0 a 125°, para focos de 0 a 700 km | Baixadas uma vez, na cópia em texto do ObsPy fixada por commit | `fixtures/ak135/` | Observado (modelo publicado) |
| EarthScope | Lista de estações sismológicas em 01/01/2024 | Baixado uma vez | `apps/web/public/fixtures/stations-2024-01-01.txt` | Observado |
| ICU no Node e no navegador | Nomes de países em português e fusos horários históricos (tzdb) | Vem com o runtime, Node fixado em `.nvmrc` | Não há arquivo | Referência |

Os scripts que baixam e preparam os arquivos fixos são `scripts/fixtures.ts` e `scripts/context-data.ts`. Cada arquivo guarda a fonte, a licença e a data em que foi obtido.

## 2. O que o Atlas produz

Tudo nesta tabela é calculado pelo Atlas, de forma determinística, a partir das fontes acima.

| Produto | Base que a tela mostra | Onde | Situação |
|---|---|---|---|
| Observação normalizada e catálogo com revisões | Observado | `packages/domain/src/normalize/`, `catalog.ts` | Revisto na onda 1 (4.1) |
| Evento fundido | Observado | `packages/domain/src/event.ts` | Revisto na onda 1 (4.2) |
| Momento, identidade e estágio | Calculado | `packages/domain/src/lifecycle.ts`, `apps/engine/src/detection.ts` | Revisto na onda 1 (4.3) |
| Texto do momento, gravado com versão | Cada frase leva as bases dos seus fatos | `packages/domain/src/describe/describe.ts` | Revisto na onda 1 (4.4) |
| Réplicas e sequências | Calculado | `packages/domain/src/cluster.ts`, `detect.ts` | Revisto no processo 2.1 (4.5) |
| Raridade e histórico do lugar | Calculado | `packages/domain/src/history.ts` | Revisto no processo 2.2 (4.6) |
| Destaque e pontuação | Calculado | `packages/domain/src/detect.ts` | Revisto no processo 2.3 (4.7) |
| Lugar e distâncias | Calculado | `describe/place.ts`, `regions.ts`, `geodata.ts` | Revisto no processo 2.4 (4.8) |
| Contexto de placas, só tremores rasos | Calculado | `describe/plates.ts` | Revisto no processo 2.5 (4.9) |
| Frente das ondas P e S | Reconstrução aproximada | `packages/core/src/waves.ts`, `traveltimes.ts` | Revisto na etapa 5 (5.6) |
| Posição da Estação Espacial | Calculado | `packages/core/src/orbit.ts` | Sem mudança (5.7) |
| Arquivo | Calculado | `apps/engine/src/archive.ts` | Revisto na onda 1 (5.8) |

## 3. Versões dos métodos

Cada processo tem um número de versão em `packages/domain/src/versions.ts`. O texto gravado de cada momento guarda as versões de que dependeu, o resumo dos dados de contexto e a versão do Node, do ICU e da base de fusos. Quando uma versão muda, o motor gera o texto de novo na rodada seguinte.

| Processo | Versão | O que mudou |
|---|---|---|
| Fusão | 2 | Tolerância de magnitude maior quando os registros coincidem em tempo e lugar. Duplicatas do próprio USGS entre redes, pelo campo `ids` e pela mesma regra |
| Agrupamento | 2 | Janela clássica sem encadeamento, raio das réplicas pelo comprimento de ruptura a partir de M7,5, tremores anteriores só na distância clássica |
| Agrupamento | 3 | Réplicas de tremores fora da vista do ao vivo, pelo catálogo histórico e pelos momentos congelados. Uma réplica só vira momento pela relevância própria |
| Detecção | 2 | Enxames fora da publicação. Cidades sem bairros na conta de exposição |
| Detecção | 3 | Sequência exige 5 réplicas de magnitude 4 ou mais. O momento notável leva o grupo inteiro, e nenhuma réplica vira momento à parte |
| Detecção | 4 | Raridade pela mesma busca do histórico: principais a até 300 km, nos anos completos, com limite de 90%. Fundo dos enxames pela mesma busca |
| Detecção | 5 | Significativo para o USGS como motivo. Maior cidade a até 50, 100 ou 200 km do foco no lugar da soma da população. Raro só com cidade perto |
| Ciclo de vida | 2 | Congelamento depois de 3 dias, momentos retirados com referência, ids sem repetição, janela que carrega os momentos em andamento |
| Texto | 2 | Sem Sol e sem população. Data sempre com o ano. Três nomes de relógio. Placas só para tremores rasos. Histórico com regras de cobertura. Réplicas com a magnitude mínima contada |
| Texto | 3 | Réplicas contadas a partir de magnitude 4 no ao vivo. Um notável com réplicas também conta as réplicas |
| Texto | 4 | Histórico sem réplicas, com a contagem e o último tremor. Sem "o mais forte desde" |
| Texto | 5 | Uma réplica de terremoto anterior diz de qual, e conta os tremores seguintes sem chamá-los de réplicas dela |
| Texto | 6 | Título com a cidade de referência, a região da fonte no mar longe de cidades, e o oceano só em último caso |
| Texto | 7 | "No interior da placa" de volta sob três condições. Subducção preferida nos empates perto das fossas. A dorsal forma "crosta nova" |
| Texto | 8 | Nomes romenos com vírgula embaixo (Brașov), Golmud no lugar do nome em pinyin, e São Francisco |
| Texto | 10 | Título, abertura e linha de cima da ficha 4.10, nomes consagrados do USGS e nomes curtos de cidades. A versão 9 foi um passo intermediário e não chegou a ser publicada |
| Texto | 11 | 49 nomes consagrados, com a fonte do nome na nota e o nome em português quando fontes confiáveis o sustentam (D51) |
| Texto | 12 | "Mar do Caribe" no lugar de "Mar das Caraíbas", a grafia de Portugal que vinha do Natural Earth (D62) |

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
1. **Estágios.** Candidato (uma fonte só, preliminar), confirmado, em andamento (grupo com tremor nas últimas 48 h), encerrado, revisado (mudou depois de encerrado) e retirado. O estágio é gravado quando a detecção roda. Agora confere as 48 h de novo a cada pedido, com o último tremor do grupo, para uma sequência não continuar "em andamento" só porque a detecção parou (D48).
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

**Os limites.** O lugar ainda escolhe a cidade mais próxima, e não a mais conhecida, e chama de "Oceano Pacífico" tremores a 100 km da costa do Japão (processo 2.4). Os títulos ainda são mecânicos (onda 3).

**A validação.**
- Testes (`packages/domain/test/describe.test.ts`): todo número do texto existe nos fatos; todo fato e parágrafo tem base; nenhum travessão; nada de população ou de Sol; placas só em tremores rasos; "desde 1900" só para magnitude 7 ou mais; "tão forte quanto este" só a partir de 4,5; toda abertura com o ano.
- Na API local: os textos de Valdivia 1960, Alasca 1964, Tōhoku 2011, Panamá e Yukon foram lidos um a um depois da mudança.

**O código.** `describeMoment` em `packages/domain/src/describe/describe.ts` e `format.ts`, o histórico em `packages/domain/src/history.ts`; `describeWith` e `isCurrent` em `apps/engine/src/detection.ts`; a coluna `description` em `apps/engine/migrations/0004_descriptions.sql`.

### 4.5 Réplicas e sequências

Revisto no processo 2.1 da onda 2, em 01/12/2026.

**A pergunta.** Quais tremores vieram por causa deste? Separar o tremor principal das réplicas diz qual é o acontecimento e qual é o rastro dele. Sem isso, uma réplica vira um momento à parte, ou anos de atividade de uma região viram um momento só.

**Os dados.** Os eventos fundidos (4.2) de magnitude 2,5 ou mais. No Arquivo, o catálogo histórico do USGS, que só tem magnitude 6,5 ou mais antes de 1973 e 4,5 ou mais depois.

**O método.** A janela de espaço e tempo de Gardner e Knopoff (1974), na forma publicada por van Stiphout e outros (2012), aplicada sem encadeamento. Para M7,5 ou mais, o raio das réplicas cresce até o comprimento da ruptura, pela relação de Wells e Coppersmith (1994).

**Como funciona.**
1. Os tremores são ordenados do maior para o menor.
2. O maior que ainda não tem dono vira tremor principal. Ele fica com os tremores sem dono que caem na janela dele:
   - **depois:** até T dias e até L km;
   - **antes:** até 14 dias, e só na distância clássica, porque antes do tremor principal ainda não há ruptura.
3. Um tremor que entrou num grupo não abre janela própria. É isso que impede o encadeamento: na versão anterior, um tremor dentro da janela de outro, que estava dentro da janela de um terceiro, juntava os três.
4. O grupo é uma **sequência** quando o principal tem magnitude 5 ou mais, há pelo menos 5 réplicas de magnitude 4 ou mais, e o principal fica pelo menos 0,5 acima da média dos três seguintes.
5. Um grupo que não é sequência ainda pode virar um **notável**, pelo tremor principal. Nesse caso o momento leva o grupo inteiro, e o texto conta as réplicas. Nenhuma réplica vira momento à parte.
6. O texto conta as réplicas a partir de magnitude 4 no ao vivo. No Arquivo, a partir de 4,5 depois de 1973 e de 6,5 antes, que é o que o catálogo guarda. As menores ficam no detalhe do fato, sem entrar na conta.

Exemplo, Panamá, 31/10/2026, M5,2. A janela de um 5,2 vai até 46 km e 184 dias. Antes, o encadeamento juntava 410 tremores espalhados por 173 km, e o texto falava em 408 réplicas. Agora o grupo tem 157 tremores, todos a até 42 km. Desses, 19 réplicas têm magnitude 4 ou mais. As outras 137 são pequenas, e 151 das 156 réplicas só aparecem no EMSC, registradas pela rede local panamenha.

Exemplo, Tōhoku, 11/03/2011, M9,1. Antes, o grupo ia de fevereiro de 2008 a outubro de 2026, com 5.197 tremores. Agora vai de 26/02/2011 a fevereiro de 2014, com 4.631. Começa com a atividade que antecedeu o tremor, a até 129 km do epicentro, inclui o 7,3 de dois dias antes e o 7,9 de meia hora depois, e termina no fim da janela de tempo de um 9,1.

**Os parâmetros.**

| Parâmetro | Valor | Por quê |
|---|---|---|
| Distância da janela | L = 10^(0,1238·M + 0,983) km: 42 km para M5, 82 km para M7,5 | Gardner e Knopoff (1974), na forma de van Stiphout e outros (2012) |
| Tempo da janela | T = 10^(0,032·M + 2,7389) dias para M ≥ 6,5, e 10^(0,5409·M − 0,547) abaixo: 6 meses para M5, quase 3 anos para M9 | Idem |
| Raio das réplicas a partir de M7,5 | O maior entre L e o comprimento de ruptura, 10^(−2,44 + 0,59·M) km: 145 km para M7,8, 849 km para M9,1 | Wells e Coppersmith (1994), relação para todos os tipos de falha. A janela clássica, de 129 km para M9, não cobre uma ruptura de centenas de quilômetros |
| Tremores anteriores | Até 14 dias, na distância clássica | Tremores que antecedem o principal acontecem perto do ponto onde a ruptura começa |
| Magnitude mínima no agrupamento | 2,5 | Abaixo disso as fontes quase não publicam fora das redes densas |
| Magnitude mínima na contagem | 4 | Medido no mês de teste: acima de 4 as contagens se comparam entre regiões. Abaixo, elas medem a rede local. Em Ruteng, 157 das 159 réplicas só vêm do EMSC |
| Sequência | M ≥ 5, pelo menos 5 réplicas de 4 ou mais, dominância de 0,5 | A lei de Båth diz que a maior réplica costuma ser 1,2 ponto menor que o principal. Exigir réplicas de 4 ou mais tira a vantagem das regiões com rede densa |

A escolha do raio cheio da ruptura foi medida. A tabela conta tremores de magnitude 5 ou mais, por faixa de distância do epicentro, na janela de tempo depois do tremor e num intervalo igual antes dele:

| Faixa | Tōhoku 2011, depois e antes | Chile 2010 | Sumatra 2004 |
|---|---|---|---|
| 0 a 100 km | 164 e 19 | 104 e 4 | 51 e 16 |
| 100 a 300 km | 662 e 58 | 317 e 4 | 291 e 11 |
| 300 a 400 km | 96 e 15 | 27 e 7 | 86 e 2 |
| 400 a 500 km | 18 e 20 | 17 e 14 | 57 e 7 |
| 500 a 850 km | 41 e 47 | 26 e 24 | 385 e 17 |

Em Tōhoku e no Chile, a atividade volta ao normal depois de 400 km. Em Sumatra, que rompeu para um lado só, por mais de mil quilômetros, ela segue alta até 850 km. Metade do comprimento de ruptura perderia a maior parte das réplicas de Sumatra. O raio cheio inclui, em Tōhoku, uns 6% de tremores de 5 ou mais que aconteceriam de qualquer jeito.

**Os limites.**
- Em rupturas que se abrem para os dois lados, o raio cheio inclui tremores comuns entre 400 e 850 km, como mostra a tabela.
- Em rupturas para um lado só, maiores que o comprimento previsto, a ponta fica de fora. Em Sumatra, as ilhas Andamã ficam a mais de 850 km.
- Tremores disparados por outro, como o 8,6 de Nias em 2005, três meses depois de Sumatra, entram como réplicas. A janela não distingue disparo de réplica.
- Um tremor independente que cai dentro da janela vira réplica. É o preço de um método sem parâmetros por região.
- A profundidade não entra. Um tremor profundo e um raso no mesmo lugar podem cair no mesmo grupo.
- Em regiões longe de qualquer rede, a cobertura pode começar acima de 4, e a contagem sai menor.
- A janela de um M6 dura mais de um ano. O momento fica "em andamento" só até 48 horas depois do último tremor, mas o grupo continua aceitando réplicas enquanto não congela.

**A validação.**

Casos de referência, com o resultado esperado escrito antes da mudança:

| Caso | Esperado | Obtido |
|---|---|---|
| Turquia, 06/02/2023 | Uma sequência com o 7,8 e o 7,5 | Uma sequência, 7,5 nove horas depois, grupo a até 145 km |
| Noto, 01/01/2024 | Sequência com o tremor de 5,8 de 4 minutos antes | Igual |
| Kamchatka, 29/07/2025 | Sequência do 8,8 com o 7,4 de dez dias antes | Igual |
| Panamá, 31/10/2026 | Nada além de 46 km, bem menos que 408 réplicas | 157 tremores a até 42 km, 19 réplicas de 4 ou mais |
| Ruteng, 18/11/2026 | Nada mais de 14 dias antes do principal | Começa 13,3 dias antes, grupo a até 49 km |
| Tōhoku, 11/03/2011 | Começa no 7,3 de 9 de março e termina na janela | Termina na janela. Começa em 26/02, ver abaixo |

A expectativa de Tōhoku estava errada quanto ao começo. A janela de 14 dias antes pega a atividade que antecedeu o tremor desde o fim de fevereiro de 2011, descrita na literatura sobre o terremoto. Na primeira versão, com o raio de 849 km também para os tremores anteriores, ela pegava até um 5,3 ao sul de Tóquio, a uns 480 km do epicentro. Isso levou à regra de usar só a distância clássica antes do principal.

Testes (`packages/domain/test/detect.test.ts`):
- todo tremor de um grupo está dentro da janela do seu principal, e o principal é o maior;
- os grupos são os mesmos qualquer que seja a ordem da entrada;
- o Panamá não passa de 46 km, e Ruteng não começa mais de 14 dias antes;
- Tōhoku, com o catálogo histórico, começa a menos de 14 dias, com os tremores anteriores perto do epicentro, e termina na janela, com o 7,9 dentro;
- a contagem do Panamá é 19 réplicas de 4 ou mais, com mais de 100 menores fora da conta;
- todo tremor de 6 ou mais do mês está dentro de algum momento;
- nenhum grupo tem tremores em dois momentos.

Na lista de revisão dos 30 dias, os momentos publicáveis foram de 41 para 36:
- **Viraram notáveis,** pela força ou pela gente perto: Manhattan Beach, Lospalos, Tsunagi e Fiji (6,1).
- **Deixaram de ser momento:** Illapel, Union (Filipinas), Fiji (5,5), Guatemala e Hasaki. Eram sequências só porque as redes locais registraram muitas réplicas pequenas. Quatro estavam no destaque. Se algum deles foi sentido por muita gente, o critério de impacto observado do processo 2.3 é que deve trazê-lo de volta.
- **O destaque** foi de 37 para 35 momentos, 1,2 por dia.

No Arquivo, os momentos foram de 17.868 para 15.690, com 3.670 sequências em vez de 2.020. Nenhum dos 1.717 tremores de 7 ou mais do catálogo fica sem momento. No banco local, duas rodadas seguidas da detecção não gravam nada.

**Correção de 01/12, réplicas de tremores fora da vista do ao vivo.** Achado no processo 2.2. A detecção ao vivo só vê 37 dias de tremores, e não vê os tremores dos momentos congelados. Um tremor dentro da janela de réplicas de um maior, fora dessa vista, virava momento próprio. No mês de teste, eram 8 dos 29 momentos.

1. Antes de classificar um grupo do ao vivo, o motor procura um **pai** para o tremor principal dele. O pai é o maior tremor, de magnitude igual ou maior, em cuja janela o principal cai: a mesma janela de cima, com o raio da ruptura a partir de M7,5.
2. Os candidatos a pai são os tremores principais do catálogo histórico anteriores à vista de 37 dias, já separados no processo 2.2, e os principais dos momentos congelados.
3. Com pai, o grupo é uma réplica. Nunca vira sequência nem enxame, e não pode ser raro, porque a raridade mede tremores principais (4.6).
4. Ainda pode virar notável pela relevância própria: força, gente perto e, depois do processo 2.3, impacto observado. O texto diz de qual terremoto é réplica, e conta os tremores seguintes como "tremores na mesma área", não como réplicas dele.
5. O Arquivo não muda, porque o agrupamento já vê o catálogo inteiro.

Nada de novo foi carregado: a busca usa o catálogo e o agrupamento que o processo 2.2 já tem na memória, e olha só os principais dos 3 anos anteriores à vista. A detecção do mês de teste leva 0,7 s.

| Momento do mês | Pai | Resultado |
|---|---|---|
| Yelizovo 6,7, a 191 km de profundidade | 8,8 da Kamchatka, 29/07/2025, a 202 km | Fica, por ser forte |
| Tual 6,6 | 6,7 de 14/07/2025, a 36 km | Fica, por ser forte |
| Fiji 6,1 | 6,2 de 10/02/2026, a 31 km | Fica, por ser forte |
| Port-Olry 6,0 | 6,8 de 24/10/2026, a 40 km | Fica, por ser forte, como notável e não mais sequência |
| Tsunagi 5,3 | 6,8 de 28/07/2026, a 42 km | Fica, pela gente perto |
| Ruteng 5,8 | 7,8 de 14/08/2026 | Sai |
| Panamá 5,2 | 7,7 de 09/10/2026 | Sai |
| Puerto Madero 5,2 | 7,3 de 17/07/2026 | Sai |

- Os momentos publicáveis vão de 29 para 26, e o destaque de 28 para 26, 0,9 por dia.
- Os enxames suspensos vão de 10 para 5. Os três do Panamá eram réplicas do 7,7 de outubro, e os de Nagqu e de Sola também caem na janela de tremores maiores.
- No banco local, os três momentos que saíram foram retirados, e a segunda rodada da detecção não grava nada.

Limites da correção:
- O catálogo é atualizado todo mês (D56). Se a atualização falhar por mais de 45 dias, a vista de 37 dias passa do fim do catálogo, e um tremor grande entre os dois só é visto se estiver num momento carregado, o que vale para os últimos 67 dias. Atualizar o catálogo resolve, e é o mesmo passo manual da ficha 4.6.
- A profundidade continua fora, como no resto desta ficha. Yelizovo, a 191 km de profundidade, sai como réplica do 8,8, que foi raso, a 202 km dali.

Testes (`packages/domain/test/detect.test.ts`): o 8,8 da Kamchatka é o pai de Yelizovo, que fica por ser forte e com raridade zero; Tsunagi fica pela gente perto; nenhuma réplica herdada é sequência ou rara, e todo pai é anterior à vista; Ruteng, Panamá e Puerto Madero saem, sem deixar tremor em outro momento; o principal de um momento congelado também serve de pai; sem pai anterior à vista, Ruteng volta a ser sequência. Os testes de contagem e de identidade do processo 2.1 rodam sem pai, para medir só o que testam.

**O código.** `clusterEvents`, `inWindow`, `windowKm`, `ruptureLengthKm` e `CLUSTERING` em `packages/domain/src/cluster.ts`; `parentOf` em `packages/domain/src/history.ts`; `classifyCluster` e `detect` em `packages/domain/src/detect.ts`; o parágrafo das réplicas em `packages/domain/src/describe/describe.ts`; `archiveFloor` em `apps/engine/src/archive.ts`.

### 4.6 Raridade e histórico do lugar

Revisto no processo 2.2 da onda 2, em 01/12/2026.

**A pergunta.** Um tremor deste tamanho é comum ou raro neste lugar? A resposta entra na pontuação, que decide o destaque, e na frase de histórico do texto. Antes eram duas contas sobre o mesmo catálogo, e elas se contradiziam. Tual, M6,6, saía "raro ali, um a cada 9,7 anos", e o texto do mesmo momento podia dizer que um 6,7 tinha atingido a área em julho de 2025.

**Os dados.** O catálogo histórico do USGS (`fixtures/usgs/history.json.gz`): magnitude 6,5 ou mais de 1900 a 1972, e 4,5 ou mais de 1973 até a última atualização mensal. A grade de frequência separada (`seismicity-m45-1973-2026.json`) saiu. Era o mesmo catálogo contado de outro jeito: num raio de 200 km, com faixas de magnitude, extrapolação e uma suposição fixa quando não havia nenhum tremor.

**O método.** Uma busca só, que serve à pontuação, ao texto e à lista de revisão:
1. as réplicas saem do catálogo pelo mesmo agrupamento dos momentos (4.5), e cada sequência conta uma vez, pelo tremor principal;
2. a busca conta os tremores principais de magnitude M ou mais num raio de 300 km, só nos anos em que o catálogo é completo para M, até uma hora antes do primeiro tremor do momento;
3. a contagem vira um período de retorno com margem: o limite inferior, com 90% de confiança, de uma taxa de Poisson.

**Como funciona.**
1. Ao carregar o catálogo, o motor agrupa os 296.933 tremores, em 1,1 s, e marca os 122.911 que são principais.
2. A magnitude comparada é a do tremor, com uma casa decimal. Abaixo de 4,5 é 4,5, o menor tamanho que o catálogo guarda.
3. O começo da busca depende dessa magnitude: 1900 para 7 ou mais, 1973 para 5 a 6,9 e 2000 para 4,5 a 4,9. Com menos de 10 anos de busca, não há resultado nem frase.
4. A busca conta os principais de magnitude comparada ou mais, a até 300 km, do começo até uma hora antes do primeiro tremor do momento, e guarda o último.
5. A taxa é o limite superior de 90% da contagem, dividido pelos anos. Para um tremor abaixo de 4,5, a taxa de 4,5 é multiplicada por 10^(4,5 − M), pela lei de Gutenberg e Richter. O período de retorno é o inverso da taxa.
6. O tremor é **raro** quando esse período passa de 5 anos, com as condições de antes: magnitude 4 ou mais, e 4,8 ou mais ou 20 mil pessoas perto.
7. O texto diz a contagem e o último tremor. Com zero, diz que não houve nenhum, e só então o título pode ser "Um tremor raro".
8. Saíram as frases "o mais forte desde" e "um dos mais fortes". Com zero tremores de magnitude M ou mais, a frase "nenhum" diz o mesmo sem depender de uma margem.

Exemplo, Tual, 16/11/2026, M6,6. Sem contar réplicas, o catálogo tem 14 tremores de 6,6 ou mais num raio de 300 km desde 1973, o último em julho de 2025, de 6,7. O limite de 90% dá um período de pelo menos 2,7 anos: não é raro. O momento continua no destaque por ser forte.

Exemplo, Watson Lake, Canadá, 28/11/2026, M5,1. Nenhum tremor de 5,1 ou mais num raio de 300 km desde 1973. Antes, sem nenhum tremor por perto, o número vinha só da suposição fixa e saía "um a cada 429 anos". Agora, zero em 54 anos dá pelo menos 23 anos, que é o máximo que o catálogo permite afirmar.

Exemplo de frase, Noto, 01/01/2024, M7,5: "Desde 1900, o catálogo do USGS tem um só tremor de magnitude 7,5 ou mais num raio de 300 km, sem contar réplicas. Foi em 1964, de magnitude 7,6."

**Os parâmetros.**

| Parâmetro | Valor | Por quê |
|---|---|---|
| Raio | 300 km | O mesmo da frase revista na onda 1. Com 200 km, as contagens de 6 ou mais caem para 0 a 3, e o limite vira quase só margem. Dorsais e fossas são linhas, e um círculo pequeno pega um trecho curto: o 6,0 da dorsal Pacífico-Antártica tem 1 principal a até 200 km e 8 a até 300 km |
| Réplicas | Fora, pelo agrupamento da ficha 4.5 | Uma sequência grande inflava o lugar. Perto de Hasaki, no Japão, 70 tremores de 6,1 ou mais a até 300 km são 32 sequências |
| Anos completos | 1900 para 7 ou mais, 1973 para 5 ou mais, 2000 para 4,5 ou mais | As regras da onda 1 (N5). Entre 1973 e 1979 há 2,3 vezes menos tremores de 4,5 por ano do que entre 2010 e 2019 |
| Confiança | 90%, limite inferior do período | Com poucas contagens, o período estimado varia muito. O limite diz o que o catálogo sustenta. Zero tremores correspondem a até 2,3 esperados, então 54 anos sem nenhum dão pelo menos 23 |
| Mínimo de anos | 10 | Com menos, nem zero tremores provaria raridade: 10 anos sem nenhum dão no máximo 4,3 anos de período |
| Raro | Período de 5 anos ou mais | O limiar de antes, agora aplicado ao limite |
| Abaixo de 4,5 | Taxa de 4,5 × 10^(4,5 − M) | Gutenberg e Richter com b = 1, para descer no máximo meio ponto. É a única extrapolação que ficou, e ela deixa o tremor menos raro, nunca mais |
| Fim da busca | Uma hora antes do primeiro tremor do momento | Nada do próprio momento entra na conta |

**Os limites.**
- O catálogo vai até a última atualização mensal (D56). Para tremores posteriores, a busca para ali. A atualização muda o resumo dos dados, o que faz o motor gerar os textos de novo.
- Só o principal conta. Se um tremor maior fica fora do raio e as réplicas dele caem dentro, nenhuma entra. Por isso a frase diz "sem contar réplicas".
- No Arquivo, o agrupamento usa o catálogo inteiro. Um tremor pode deixar de contar por ter vindo até 14 dias antes de um maior, uma informação que não existia na época.
- Gutenberg e Richter com b = 1 é uma média mundial. Onde o b local é outro, a taxa abaixo de 4,5 erra para um lado ou para o outro.
- O raio é fixo. Em dorsais e fossas, o círculo mistura trechos com atividades diferentes.
- A completude é mundial. Em regiões remotas, o catálogo pode não ser completo em 5 mesmo depois de 1973.
- Raro não quer dizer relevante. Uma dorsal sem ninguém perto pode ser rara ali. Separar uma coisa da outra é o processo 2.3.
- **Achado deste processo, corrigido no mesmo dia:** momentos ao vivo que caíam na janela de réplicas de um tremor maior, anterior aos 37 dias que a detecção enxerga. Eram 8 dos 29 no mês de teste. A correção está na ficha 4.5. Uma réplica nunca é rara, e a raridade dela fica fora da pontuação.

**A validação.**

Casos de referência, com o esperado pela hipótese:

| Caso | Esperado | Obtido |
|---|---|---|
| Tual, 16/11/2026, M6,6 | Não é raro, porque um 6,7 atingiu a área em 2025 | 14 principais de 6,6 ou mais desde 1973, o último em julho de 2025. Pelo menos 2,7 anos. Fica por ser forte |
| Bahia, 30/08/2020, M4,6 | Raro, sem nenhum 4,5 ou mais por perto | Nenhum desde 2000 num raio de 300 km. Pelo menos 9 anos. Continua momento só por ser raro |
| Dorsais remotas: Pacífico-Antártica 6,0, Meso-Atlântica 5,8, Junção Tríplice de Galápagos 5,2 | Raridade pela contagem, sem o recorte de 200 km | Nenhuma é rara: 8, 16 e 12 principais desde 1973. A de 6,0 fica por ser forte, as outras duas saem |
| Watson Lake, 28/11/2026, M5,1, um lugar sem registro | Raro, com o período limitado pelos anos do catálogo, não 429 anos | Nenhum desde 1973. Pelo menos 23 anos |

Testes (`packages/domain/test/detect.test.ts` e `describe.test.ts`):
- o limite de Poisson de 90%, com 0, 3 e 14 tremores;
- Tual não é raro, com o 6,7 de 2025; a Bahia é rara; Watson Lake fica entre 20 e 25 anos; as dorsais não são raras;
- a sequência de Tōhoku conta uma vez só;
- abaixo de 4,5, a comparação é com 4,5 e a taxa escala por Gutenberg e Richter;
- todo "raro" do mês tem período de pelo menos 5 anos;
- o texto e a pontuação leem a mesma busca: a contagem do texto é a da evidência do momento, e "Um tremor raro" só aparece com zero;
- uma busca com menos de 10 anos não dá resultado.

Na lista de revisão dos 30 dias, os momentos publicáveis foram de 36 para 29:
- **Saíram, porque eram só raros:** Junção Tríplice de Galápagos 5,2 (12 principais desde 1973), Yap 5,2 (8), Kavieng 5,8 (44), dorsal Meso-Atlântica 5,8 (16), Khorixas, Namíbia, 4,9 (5 desde 2000, o último em outubro de 2026), Amalner, Índia, 4,2, e Madhya Pradesh, Índia, 4,3. Os dois da Índia ficam perto do limite, em região estável e com cidade perto. São candidatos naturais do processo 2.3.
- **Deixaram de ser raros, mas seguem por serem fortes:** Tual, Yelizovo, Lospalos e a dorsal Pacífico-Antártica.
- **Continuam raros,** agora com a contagem na linha: Attu, Watson Lake, Balleny, Maurício, Vanuatu 6,5, Yanglong, Carhuamayo, Mwene-Ditu e Masumbwe.
- **O destaque** foi de 35 para 28 momentos, 0,9 por dia.
- **Enxames suspensos:** a taxa de fundo também vem da busca nova, sem réplicas. A lista à parte ganhou um candidato perto de Sola, Vanuatu, e tem 10 em vez de 9.

No Arquivo, os momentos foram de 15.690 para 13.530. As sequências continuam 3.670, e os notáveis vão de 12.020 para 9.860. Nenhum dos 1.717 tremores de 7 ou mais fica sem momento. A montagem leva 16 s. No banco local, a segunda rodada da detecção não grava nada.

**O código.** `indexHistory`, `localHistory`, `historyUntil`, `poissonUpper` e `HISTORY` em `packages/domain/src/history.ts`; `assess` e o fundo dos enxames em `packages/domain/src/detect.ts`; o parágrafo do histórico em `packages/domain/src/describe/describe.ts`; o motivo "raro" da lista em `apps/engine/src/report.ts`; o download do catálogo em `scripts/context-data.ts`.

### 4.7 Relevância e destaque

Revisto no processo 2.3 da onda 2, em 01/12/2026.

**A pergunta.** Quais tremores merecem virar momento, e quais entram primeiro no destaque? Um tremor que muita gente sentiu deve entrar, mesmo pequeno. Um tremor raro num lugar onde ninguém mora não precisa entrar. Antes, quatro tremores sentidos por muita gente ficavam de fora (Pinnacles, Point MacKenzie, Vrancea e Ürümqi), e dorsais remotas entravam por serem raras.

**Os dados.**
- Do USGS, em cada registro: a significância (`sig`), o número de relatos do formulário Did You Feel It? (`felt`) e o alerta PAGER (`alert`). Os três mudam com os dias, e chegam pela consulta de revisões (4.1). O EMSC não manda nenhum deles.
- Do GeoNames: as cidades de 15 mil habitantes ou mais, sem bairros desde a onda 1.
- A raridade da ficha 4.6.

**O método.** Um tremor vira momento notável por um ou mais destes motivos:
1. **forte:** magnitude 6 ou mais, como antes;
2. **significativo para o USGS:** significância acima de 600, ou alerta PAGER amarelo, laranja ou vermelho;
3. **perto de cidade grande:** magnitude 4,5 ou mais, com uma cidade de 500 mil habitantes ou mais a até D(M) do foco;
4. **raro:** pelo limite da ficha 4.6, desde que exista alguma cidade a até D(M) do foco.

D(M) é uma distância por faixa de magnitude: 50 km abaixo de 5, 100 km de 5 a 5,9 e 200 km de 6 em diante. É medida até o foco, o ponto da ruptura em profundidade, e não até o epicentro. A população não aparece no texto. Ela é um sinal interno, como recomendava a decisão B do plano, que estava em aberto e segue aqui a recomendação.

**Como funciona.**
1. Para o tremor principal de cada grupo, e para cada tremor isolado, o motor calcula D(M) e procura a maior cidade a até essa distância do foco, sem somar cidades.
2. Lê a significância e o alerta PAGER do registro do USGS, quando existe.
3. Aplica os quatro motivos. Uma réplica de terremoto anterior (4.5) pode ter todos, menos raro.
4. A nota é intensidade × (0,3 + 0,7 · raridade) × (0,3 + 0,7 · proximidade) × confiança. A proximidade agora vem da população da maior cidade a até D(M), e não mais da soma no raio de percepção.
5. O destaque aceita até 4 notáveis e 2 sequências por dia UTC, com nota de pelo menos 0,05. Forte e significativo entram mesmo com nota menor.
6. Um significativo abaixo de magnitude 4 também é avaliado. Antes, nada abaixo de 4 era.

Exemplo, Ürümqi, China, 22/11/2026, M5,0, a 10 km de profundidade. D(5,0) é 100 km. A maior cidade a até 100 km do foco é Ürümqi, com 4,1 milhões de habitantes, a 53 km. O tremor tem 1 relato e significância 385, então só o sinal da cidade o traz.

Exemplo, Pinnacles, Califórnia, 20/11/2026, M5,0. A maior cidade a até 100 km é Salinas, com 157 mil. Mas o USGS recebeu 3.780 relatos, e a significância é 1.002. Entra como significativo.

**Os parâmetros.**

| Parâmetro | Valor | Por quê |
|---|---|---|
| Significância | Acima de 600 | O corte do próprio USGS para a lista de terremotos significativos. Conferido em 01/12/2026 em earthquake.usgs.gov/earthquakes/browse/significant.php: a significância soma o maior entre um termo de magnitude e um de PAGER a um termo de relatos |
| PAGER | Amarelo ou mais | Na fórmula do USGS, o amarelo pesa 500, abaixo do corte. O Atlas aceita o alerta sozinho, porque ele é a estimativa de impacto do próprio USGS, e não depende de relatos |
| D(M) | 50, 100 e 200 km | Faixas simples, só para dizer "perto". Não é raio de percepção: estimar onde o tremor é sentido exige uma equação de intensidade (R10), adiada. Com o raio de percepção antigo, de 50 km para M5, Ürümqi ficava de fora por 3 km |
| Até o foco | Distância em três dimensões | Um tremor profundo fica longe da superfície. Antes, abaixo de certa profundidade, a população caía de uma vez para zero (N3). Agora a distância cresce aos poucos |
| Cidade grande | 500 mil habitantes | O número de antes, agora para uma cidade só. Medido: com 1 milhão, saíam Tsunagi (Kumamoto, 739 mil) e Chaparral (Ibagué, 530 mil) |
| Cidade para raro | Qualquer cidade do GeoNames, a até D(M) | A proposta R6 do diagnóstico: raro só onde há gente. O GeoNames só lista cidades de 15 mil ou mais |
| Piso de magnitude | 4, menos para significativos | Abaixo de 4, só o USGS dizendo que foi significativo justifica um momento |

**Os limites.**
- **Viés dos relatos.** O formulário do USGS é muito usado nos Estados Unidos. Os 14 tremores do mês com 500 relatos ou mais são todos americanos. Abaixo de M6,3, a significância depende dos relatos e herda esse viés. A cidade grande compensa em parte, só para cidades de 500 mil ou mais.
- **Números que mudam.** Significância e relatos crescem durante dias. Um tremor pode virar momento horas ou dias depois de acontecer.
- **Só USGS.** Um tremor só do EMSC entra por força, cidade ou raridade, nunca por significância.
- **Cidade de hoje.** O GeoNames é de 2026. No Arquivo, um tremor de 1906 é comparado com as cidades de hoje. Isso fica só por dentro, sem aparecer no texto.
- **População da China.** O GeoNames às vezes dá a população da prefeitura inteira, maior que a da cidade. Yangzhou aparece com 4,6 milhões.
- **Cidade pequena não conta.** "Alguma cidade" quer dizer 15 mil habitantes ou mais. Watson Lake, a 53 km do tremor do Yukon, não está na lista.
- **Degraus.** Com faixas, um 4,9 e um 5,0 no mesmo lugar podem ter resultados diferentes.
- **Teto do dia.** No mês de teste o teto não foi atingido: o máximo foi de 5 momentos num dia, 4 deles notáveis. Num dia mais cheio, a nota decide quem entra no destaque, e um significativo de nota baixa pode ficar fora dele, embora continue momento.

**A validação.**

Casos de referência, os cinco esquecidos do diagnóstico e as dorsais remotas:

| Caso | Esperado | Obtido |
|---|---|---|
| Pinnacles, 20/11, M5,0, 3.780 relatos | Entra pelo impacto observado | Significativo, 1.002 |
| Lea Hill, perto de Seattle, 21/11, M3,4, 2.081 relatos | O diagnóstico o queria | Fica de fora: significância 489, abaixo do corte do USGS. Uma regra própria de 500 relatos o traria, mas só pegaria tremores dos Estados Unidos: são os 14 do mês, 9 deles tremores de 3 a 4,5 na região de Los Angeles |
| Point MacKenzie, perto de Anchorage, 24/11 e 28/11, M4,2 e 4,0 | Entram | O 4,2 entra como significativo, 637, e é réplica de um 6,0 de 2025. O 4,0 fica no grupo dele |
| Vrancea, Romênia, 18/11, M5,3 a 126 km de profundidade | Entra | Significativo, 619, com 424 relatos |
| Ürümqi, 22/11, M5,0 | Entra pela cidade | Perto de cidade grande: 4,1 milhões a 53 km |
| Dorsais remotas | Saem | Galápagos e Meso-Atlântica já tinham saído no processo 2.2. A Pacífico-Antártica, 6,0, fica só por ser forte, com nota 0,14 |

Testes (`packages/domain/test/detect.test.ts`):
- as faixas de distância, e a maior cidade até o foco: Los Angeles para Manhattan Beach, nenhuma a 600 km de profundidade, Ürümqi para o tremor de 22/11;
- Pinnacles, Point MacKenzie e Vrancea entram como significativos, e Ürümqi como perto de cidade grande;
- Lea Hill, Watson Lake e as ilhas Balleny ficam de fora;
- todo raro tem uma cidade perto, e todo perto de cidade grande tem uma de 500 mil ou mais;
- um significativo entra no destaque mesmo com nota abaixo de 0,05.

Na lista de revisão dos 30 dias, os momentos publicáveis foram de 26 para 32, e o destaque de 26 para 32, 1,1 por dia:
- **Entraram:** Pinnacles, Point MacKenzie e Vrancea, como significativos; Ürümqi, Weining, Gaoyou, Shihezi e Xunchang, perto de cidade grande, todos na China, onde quase não há relatos.
- **Saíram:** Watson Lake e as ilhas Balleny, raros sem nenhuma cidade perto.
- **Mudaram de motivo:** Yanglong deixou de ser raro, por não ter cidade perto, e entrou como significativo pelo alerta PAGER amarelo. Carhuamayo perdeu a proximidade, porque Lima fica a 213 km do foco. Os tremores de 6,3 ou mais ganharam "significativo", que nessa faixa vem só da magnitude.

No Arquivo, os momentos foram de 13.530 para 12.597, com 8.927 notáveis em vez de 9.860. O catálogo histórico não tem significância, então lá só contam força, cidade e raridade. Nenhum dos 1.717 tremores de 7 ou mais fica sem momento. A montagem leva 21 s. No banco local, a segunda rodada da detecção não grava nada.

**O código.** `RULES`, `nearKm`, `significant`, `assess`, `notableReasons`, `detect` e `selectForFeed` em `packages/domain/src/detect.ts`; `largestCity` em `packages/domain/src/context.ts`; a significância e o alerta no evento em `packages/domain/src/event.ts`; o motivo na lista em `apps/engine/src/report.ts`.

### 4.8 Lugar e distâncias

Revisto no processo 2.4 da onda 2, em 01/12/2026.

**A pergunta.** Onde foi, em palavras que o leitor reconhece? O título é a primeira coisa que se lê. Antes, ele usava a cidade mais próxima: o terremoto de São Francisco em 1906 saía "perto de Daly City", o do Alasca em 1964 "a 128 km de Eagle River", e Tōhoku 2011 e Sumatra 2004 saíam só "no Oceano Pacífico" e "no Oceano Índico".

**Os dados.**
- GeoNames: cidades de 15 mil habitantes ou mais, sem bairros, com população e país.
- Natural Earth: países, e mares e oceanos com nome em português.
- O nome de região que as fontes mandam: o USGS, para tremores longe de cidades, como "Fiji region"; o EMSC, sempre, pela divisão Flinn-Engdahl. Só existe no ao vivo. O catálogo histórico do Arquivo não traz nome de lugar.

**O método.** O título passa a usar uma **cidade de referência**, e a frase do texto continua com a cidade mais próxima, como detalhe:
1. a cidade de referência é a que pesa mais quando a população é dividida pelo quadrado da distância;
2. a busca vai primeiro até 50, 100 ou 200 km, conforme a magnitude, a mesma faixa do processo 2.3, e depois até 300 km;
3. em terra, só cidades do país do epicentro;
4. no mar, sem cidade até 300 km, o título usa o nome de região da fonte, traduzido, e só em último caso o nome do mar ou do oceano.

**Como funciona.**
1. O motor acha o país, pelos polígonos do Natural Earth, ou o mar.
2. Busca as cidades a até a faixa da magnitude, no mesmo país quando o epicentro está em terra, e escolhe a de maior população dividida pelo quadrado da distância. A distância mínima na conta é 10 km, para uma cidade colada ao epicentro não vencer só por isso.
3. Se não houver nenhuma na faixa, busca até 300 km.
4. O título diz "perto de" até 60 km, "a N km de" em terra e "no mar, a N km de" no mar.
5. Sem cidade até 300 km, no mar, o título usa a região da fonte, se ela estiver na tabela de tradução: "na região de Fiji", "na Dorsal Pacífico-Antártica". Sem tradução, ou no Arquivo, vem o nome do Natural Earth: "no Mar de Coral", "no Oceano Pacífico".
6. Em terra, sem cidade até 300 km, fica a mais próxima do país até 500 km, como antes: "a 348 km de Whitehorse, Canadá".
7. A primeira frase do texto continua com a mais próxima, com rumo e distância: "O epicentro fica no Oceano Pacífico, 9 km a oeste-noroeste de Daly City, Estados Unidos."

Exemplo, São Francisco, 18/04/1906, M7,9, no mar a 9 km de Daly City. A faixa de um 7,9 é 200 km. San Jose é a maior cidade da faixa, com 997 mil habitantes, mas fica a 74 km: pesa 997 mil / 74². San Francisco tem 828 mil a 12 km: pesa 828 mil / 12², 31 vezes mais. O título fica "perto de San Francisco, Estados Unidos".

**Os parâmetros.**

| Parâmetro | Valor | Por quê |
|---|---|---|
| Peso de cada cidade | População ÷ distância² | Medido nos casos. "A maior cidade da faixa" escolhia San Jose para 1906. População ÷ distância escolhia Tóquio, a 294 km, para Noto, e Salvador para o tremor da Bahia. Com o quadrado, os cinco casos de referência saem certos |
| Distância mínima na conta | 10 km | Uma cidade pequena a 2 km não deve vencer uma grande a 15 km só pela divisão por um número pequeno |
| Faixa da busca | 50, 100 e 200 km, depois 300 km | A faixa do processo 2.3, para "perto" querer dizer a mesma coisa nos dois processos. Aberta direto a 300 km, a regra escolhia Tóquio para Noto e Medan para Sumatra |
| "Perto de" | Até 60 km | O valor de antes |
| Regiões traduzidas | As 50 que apareceram no mês de teste em tremores de 4,5 ou mais no mar, sem cidade até 300 km | O plano pedia só as que aparecem. Uma região nova cai no nome do oceano até entrar na tabela |

**Os limites.**
- **Arquivo sem regiões.** O catálogo histórico não tem nome de lugar. Tremores longe de qualquer cidade continuam "no Oceano Pacífico" lá. Calcular a região Flinn-Engdahl pelas coordenadas exigiria um arquivo novo, a tabela da divisão de 1995, que não está no repositório.
- **Cidade grande longe.** O peso pode escolher uma cidade grande mais longe que uma pequena perto. Carhuamayo, no Peru, a 7 km do epicentro, perde para Lima, a 173 km. O título diz "a 173 km de Lima, Peru", e a frase diz Carhuamayo.
- **Do outro lado da baía.** Noto 2024 sai "a 88 km de Toyama", do outro lado da baía de Toyama. Kanazawa, a capital da província, é um pouco maior, mas fica a 114 km e pesa dois terços do que pesa Toyama.
- **Nome do GeoNames.** Os nomes vêm como no GeoNames, com cerca de 50 trocados à mão (Tóquio, Pequim). Golmud, na China, sai "Guōlèmùdé".
- **Fronteiras.** O país vem dos polígonos de escala 1:50 milhões do Natural Earth. Perto de uma fronteira, o país pode sair trocado.

**A validação.**

Casos de referência:

| Caso | Antes | Esperado | Obtido |
|---|---|---|---|
| São Francisco, 18/04/1906, M7,9 | perto de Daly City | San Francisco | perto de San Francisco, Estados Unidos |
| Alasca, 28/03/1964, M9,2 | a 128 km de Eagle River | Anchorage | a 142 km de Anchorage, Estados Unidos |
| Maule, 27/02/2010, M8,8 | perto de Coelemu | Concepción | no mar, a 80 km de Concepción, Chile |
| Tōhoku, 11/03/2011, M9,1 | no Oceano Pacífico | Uma cidade da costa | no mar, a 131 km de Sendai, Japão |
| Sumatra, 26/12/2004, M9,1 | no Oceano Índico | Uma cidade da costa | no mar, a 95 km de Meulaboh, Indonésia |

Meulaboh foi a cidade mais perto do epicentro e uma das mais atingidas pelo tsunami. Banda Aceh, maior, fica fora da faixa de 200 km.

Testes (`packages/domain/test/describe.test.ts`):
- os cinco casos de referência saem como na tabela;
- a frase mantém a cidade mais próxima, Daly City em 1906;
- o peso escolhe San Francisco, e não Tóquio para Noto;
- o tremor da Bahia continua perto de Mutuípe;
- a região da fonte vale no mar longe de cidades, em minúsculas ou maiúsculas, e uma região sem tradução, ou um texto com distância, cai no nome do oceano;
- todo número do título está nos fatos: a distância até a cidade de referência virou um fato.

Resultado:
- **No Arquivo,** os títulos com "Oceano" vão de 3.189 para 2.022, os só com nome de mar ou golfo de 2.260 para 703, e os com "a N km de" de 1.036 para 5.241.
- **No ao vivo,** o mês de teste fica com um título só "no Oceano Pacífico". Os remotos passam a ter nome de região: "na região de Fiji", "na região de Maurício e Reunião".
- A lista de momentos não muda: o processo só mexe no texto.

**O código.** `describePlace`, `referenceCity`, `regionName` e `PLACE` em `packages/domain/src/describe/place.ts`; a tabela de regiões em `packages/domain/src/describe/regions.ts`; o fato da distância até a cidade do título em `packages/domain/src/describe/describe.ts`.

### 4.9 Contexto de placas

Revisto no processo 2.5 da onda 2, em 01/12/2026.

**A pergunta.** Por que aqui? É a parte do texto que liga o tremor ao movimento das placas. Na versão 1, ela errava em tremores profundos: um 6,5 a 598 km sob Vanuatu saía "numa dorsal oceânica", e tremores a 125 e 175 km sob os Andes saíam "no interior da placa" (N4). A onda 1 deixou a frase só para tremores rasos e tirou o "interior". Este processo valida os tipos de fronteira e mede quando o "interior" pode voltar.

**Os dados.** O modelo de placas PB2002 (Bird, 2003): 52 placas e os trechos de fronteira, cada um com uma classe que vem do movimento relativo das duas placas. E o catálogo histórico já sem réplicas (4.6).

**O método.** A frase só aparece para tremores rasos, a menos de 70 km de profundidade.
1. **Perto de uma fronteira,** a até 150 km: o tipo do trecho mais próximo. Se houver uma subducção até 25 km mais longe que esse trecho, vale a subducção.
2. **No interior,** só quando valem as três condições:
   - nenhuma fronteira a até 300 km;
   - menos de 20 tremores principais de 4,5 ou mais a até 300 km desde 2000;
   - nenhum de 7 ou mais a até 300 km desde 1900.
   O texto diz a placa e a distância até a fronteira mais próxima, arredondada para centenas de quilômetros.
3. Nos outros casos, nenhuma frase.

**Como funciona.**
1. O motor procura os trechos do PB2002 a até 150 km do epicentro e guarda o mais próximo, e também a subducção mais próxima.
2. Se a subducção estiver a até 25 km a mais que o trecho mais próximo, ela vence. Perto das fossas, o modelo tem trechos curtos de outros tipos colados à fossa.
3. Sem fronteira a até 150 km, o motor conta, na mesma busca do processo 2.2, os tremores principais de 4,5 ou mais desde 2000 e os de 7 ou mais desde 1900 a até 300 km, e mede a distância até o trecho de fronteira mais próximo.
4. Se o lugar passar nas três condições, o texto diz "no interior da placa".

Exemplo, Bahia, 30/08/2020, M4,6, a 10 km de profundidade. Não há fronteira a até 150 km, e a mais próxima, a dorsal entre as placas Africana e Sul-Americana, fica a 1.887 km. Há 1 tremor principal de 4,5 ou mais a até 300 km desde 2000, e nenhum de 7 ou mais desde 1900. O texto diz: "O epicentro fica no interior da placa Sul-Americana, a cerca de 1.900 km da fronteira de placas mais próxima."

Exemplo, Ürümqi, 22/11/2026, M5,0. A fronteira mais próxima do PB2002 fica a 1.476 km, mais longe que a do Congo. Mas há 106 tremores principais de 4,5 ou mais a até 300 km desde 2000: é a cordilheira do Tian Shan, uma faixa larga de deformação. Não há frase.

**Os parâmetros.**

| Parâmetro | Valor | Por quê |
|---|---|---|
| Profundidade | Menos de 70 km | A partir daí, quase todos os tremores acontecem dentro da placa que afundou no manto. A fronteira da superfície não os explica (onda 1) |
| Fronteira perto | Até 150 km | O valor da onda 1. Os casos de referência ficam a até 137 km do seu trecho (Tōhoku) |
| Preferência pela subducção | Até 25 km a mais | Medido: no mar do Peru, a "fenda" do modelo fica a 42 km e a fossa a 45 km. Sem limite, a falha de Mendocino, a 13 km, perdia para uma fossa a 59 km. Com 25 km, mudam 15 dos 329 tremores rasos do mês, quase todos empates em junções |
| Interior: distância | Mais de 300 km de qualquer fronteira | Medido: a distância sozinha não separa interior de faixa de colisão. O Tian Shan fica a 1.476 km de uma fronteira, mais que o Congo (763 km) e a Índia central (717 km). A distância só evita chamar de interior um lugar logo depois dos 150 km |
| Interior: atividade | Menos de 20 tremores principais de 4,5 ou mais desde 2000, a até 300 km | Medido em 12 interiores conhecidos (de 0 a 14) e 10 lugares em faixas de colisão do Tibete, do Tian Shan, do Irã e da China (de 62 a 520). É a mesma busca da raridade |
| Interior: grandes tremores | Nenhum de 7 ou mais desde 1900, a até 300 km | Separa a Mongólia, quieta hoje (13 tremores desde 2000) mas com um 8,3 em 1905. Nenhum dos 12 interiores tem um 7 |

**Os limites.**
- **O tipo vem do modelo.** A classe de cada trecho sai do movimento relativo das placas no PB2002, e nem sempre bate com a falha que rompeu. Na Turquia, em 2023, o modelo diz que as placas da Anatólia e Arábica se aproximam ali. O terremoto foi um deslizamento lateral na Falha da Anatólia Oriental.
- **Placas pequenas na China.** As fronteiras da placa do Yangtzé são do modelo, numa região de deformação espalhada. Os tremores de Xunchang e Weining saem "numa fenda", e a deformação ali é de compressão e deslizamento.
- **Arquivo sem profundidade.** O catálogo histórico não traz a profundidade, então nenhum momento do Arquivo tem frase de placas. Isso já era assim desde a onda 1.
- **Intermediários e profundos sem explicação.** Abaixo de 70 km, o texto diz só a classe de profundidade. A explicação pela placa que afunda fica para a ficha "Profundidade".
- **A atividade usa o catálogo inteiro,** até a última atualização, porque o interior é uma propriedade do lugar, e não do momento.
- **Mudança de nome.** A dorsal agora "forma crosta nova", e não "fundo de mar novo", porque na Islândia a dorsal está em terra.

**A validação.**

Casos de referência:

| Caso | Esperado | Obtido |
|---|---|---|
| Vanuatu, 23/11/2026, M6,5 a 598 km | Nenhuma fronteira de superfície | Sem frase de placas, só "um tremor profundo" |
| Argentina, a 175 km | Nenhum "interior" | Sem frase de placas, pela regra dos 70 km. O grupo da Argentina não está mais entre os momentos do mês, mas Carhuamayo, a 125 km, confirma: só "profundidade intermediária" |
| Islândia, Reykjanes 2023 | Dorsal entre as placas Euroasiática e Norte-Americana | Dorsal, a 5 km |
| San Andreas, Pinnacles 2026 | Deslizamento lateral entre as placas do Pacífico e Norte-Americana | Igual, a 12 km |
| Tibete, Yanglong 2026 | Nem fronteira nem interior | Sem frase: dezenas de tremores principais de 4,5 ou mais desde 2000 na região |
| Bahia, 2020 | Interior da placa Sul-Americana | Igual, a cerca de 1.900 km da fronteira |

Testes (`packages/domain/test/describe.test.ts`):
- Islândia, San Andreas e a fossa do Peru com o tipo certo;
- interior para a Bahia e o Congo, e nenhum interior para o Tibete, o Tian Shan e a Mongólia;
- nenhuma frase de placas a partir de 70 km, e "no interior da placa" só sem fronteira a até 150 km.

Resultado no banco local:
- **Os momentos:** 22 dos 41 momentos têm o tipo de fronteira, 4 têm "no interior da placa" (Tanzânia, Namíbia, Congo e Índia central) e 15 não têm frase.
- **No mês de teste,** San Juan, no Peru, passou de "numa fenda" para "numa zona de subducção".
- A lista de momentos não muda.

**O código.** `tectonicSetting`, `plateInterior`, `nearestBoundaryKm`, `INTERIOR`, `SUBDUCTION_MARGIN_KM` e os textos em `packages/domain/src/describe/plates.ts`; o parágrafo em `packages/domain/src/describe/describe.ts`.

### 4.10 Títulos, aberturas e linha de cima

Revisto na onda 3, em 01/12/2026, depois de duas rodadas de proposta ([titulos-e-aberturas.md](revisao/titulos-e-aberturas.md)).

**A pergunta.** Como contar, em duas linhas e uma frase, o que torna o momento notável, sem transformar todo tremor em manchete? Antes, quase todo título era "Tremor de magnitude X perto de Y", e a abertura era sempre a data e a hora.

**Os dados.** Os fatos que o texto já calcula, cada um com a sua base: motivos do momento (4.5 a 4.7), cidade de referência e região (4.8), histórico (4.6), placas (4.9), relatos do questionário do USGS e o nome que o USGS dá aos grandes terremotos.

**O método.** Cada peça do cartão diz uma coisa só, sem repetir as outras:
- **Linha de cima:** "Arquivo", só no Arquivo; o tipo; a data ou "há quanto tempo"; e o país. Sem país quando o título já diz uma região ou um mar.
- **Título:** o fato principal e o lugar, sem o país e sem a magnitude.
- **Abertura:** a característica mais interessante que o título não disse.
- **Números:** a magnitude sempre primeiro. Os outros números não repetem o que a abertura diz.

**Como funciona.**

O título é o primeiro caso que valer:
1. Nome consagrado: "O grande terremoto de Tōhoku".
2. Sequência: "Um grande terremoto e suas réplicas ao largo de Sendai". Se passar de 55 caracteres, sai "e suas réplicas", que a linha de cima e a abertura já contam.
3. Forte: "Um tremor forte a 173 km de Lima".
4. Sentido, quando o USGS o chama de significativo e 100 pessoas ou mais responderam ao questionário: "Sentido por milhares de pessoas perto de Los Angeles".
5. Raro, quando o último tremor do mesmo tamanho foi há 5 anos ou mais: "Um tremor raro a 86 km de Mwene-Ditu".
6. Alerta PAGER: "Um tremor com alerta de impacto a 183 km de Golmud".
7. Os outros: "Um tremor perto de Ürümqi".

A abertura é a primeira que valer: onde ficou o epicentro, para os nomes consagrados; a réplica de um terremoto anterior; as réplicas registradas; a raridade; as pessoas que disseram ter sentido; o alerta PAGER; a profundidade, a partir de 300 km; o interior da placa, uma dorsal, uma falha no fundo do oceano ou uma subducção; a profundidade, de 70 a 300 km; o lugar exato, com distância e rumo.

Exemplos:
- "Foram registradas 4.574 prováveis réplicas de magnitude 4,5 ou mais. A maior teve magnitude 7,9."
- "No questionário do USGS, 28.961 pessoas disseram ter sentido o tremor."
- "Sem contar réplicas, foi o primeiro tremor de magnitude 5,0 ou mais num raio de 300 km desde 1973."
- "Provável réplica do terremoto de magnitude 8,8 de 29 de julho de 2025, cujo epicentro ficou a 202 km."

**Os parâmetros.**

| Parâmetro | Valor | Por quê |
|---|---|---|
| Palavras de tamanho | "tremor" abaixo de 6; "tremor forte" de 6 a 6,9; "grande terremoto" a partir de 7 | Faixas objetivas do próprio Atlas. O USGS não publica uma tabela de classes; a página oficial sobre magnitude dá só um exemplo, que trata um 6,3 como "strong". A faixa de 6 também é a do motivo "forte" (4.7) |
| "Perto de" | Até 60 km | O mesmo da ficha 4.8 |
| Sentido | Significativo para o USGS e 100 respostas ou mais | Abaixo de 100 respostas, "sentido" diria pouco. "Por milhares" a partir de mil, "por centenas" abaixo |
| Raro no texto | O último do mesmo tamanho há 5 anos ou mais | O mesmo limiar da raridade (4.6). Com um tremor igual há poucos meses, "raro" soaria como contradição, embora a taxa de 54 anos sustente a raridade. A raridade continua na pontuação |
| Sequência curta | Até 55 caracteres com "e suas réplicas" | Medido: acima disso, o título passa de duas linhas nas telas largas |
| Nome consagrado | Lista curada de 49 tremores, cada um ligado a um evento do USGS. O nome é o do USGS, em português, ou o nome consagrado em português quando fontes confiáveis o sustentam | Reconhecido por tempo (2 minutos), magnitude (0,2) e lugar (100 km), porque o Arquivo guarda o tempo arredondado ao minuto. A lista parte dos 20 maiores desde 1900 e dos de 3 mil mortes ou mais, sem que isso exclua outros reconhecidos, como Loma Prieta e Northridge |
| Largura do cartão | `min(44vw, 720px)` nas telas a partir de 761 px | A letra do título cresce com a tela; com o cartão preso em 540 px, títulos de duas linhas iam para três em 1440 e 1920 |

**Os limites.**
- **Nomes consagrados:** a lista é curada à mão e não cresce sozinha. Um grande terremoto novo sai com o título pela regra até alguém conferir o nome e incluí-lo. A lista e as fontes de cada nome estão em [revisao/opcionais.md](revisao/opcionais.md).
- **Nomes do GeoNames:** alguns nomes oficiais longos foram trocados à mão (Acapulco, Tapachula, Lázaro Cárdenas e outros). Na China, os sufixos "Zhen" e "County" saem por regra. Outros podem aparecer com o nome oficial completo.
- **Momentos congelados:** um momento congelado guarda os motivos da época em que foi detectado (D34). O texto dele é refeito com a regra nova, mas os motivos não mudam.
- **O questionário do USGS** é muito usado nos Estados Unidos e pouco fora deles (4.7).

**A validação.**
- **Duas linhas, medido no cartão real.** Os 4.707 títulos diferentes do Arquivo e do ao vivo foram postos, um a um, no título de um cartão aberto no site, e contados em linhas. Cabem em duas linhas em 1024 × 768, 1280 × 800, 1440 × 900 e 1920 × 1080. No celular, a medição anterior aos últimos nomes curtos deu 1 título com três linhas, e esse nome foi trocado.
- **Magnitude sempre visível.** No celular e em telas baixas, a fileira de números mostra só a magnitude, em vez de sumir. O cartão de Agora ganhou a magnitude, e as listas de momentos e do Arquivo mostram a magnitude na linha de cima de cada item.
- **Safari, sonda de 10 s:** Agora a 60 quadros por segundo, com p95 de 17 ms; Arquivo a 59, com p95 de 17 ms e um quadro de 172 ms ao carregar os pontos (`docs/medicoes/brutas/2026-12-01`).
- **Capturas** da interface real em `docs/revisao/capturas-onda-3`, de 03 a 10.
- **Testes** (`packages/domain/test/describe.test.ts`):
  - a magnitude é sempre o primeiro número;
  - nenhum número repete a abertura;
  - o país não aparece no título;
  - as construções recusadas na revisão não aparecem;
  - os nomes consagrados são reconhecidos com a margem e só com ela.

**O código.** `describeMoment` e `TITLE` em `packages/domain/src/describe/describe.ts`; a lista de nomes em `packages/domain/src/describe/named.ts`; os nomes curtos em `place.ts`; o cartão, a linha de cima e as listas em `apps/web/src/vigilia/Vigilia.tsx`, `ui/Panels.tsx` e `vigilia.css`.

## 5. Processos no estado atual

Estes processos ainda não passaram pela revisão um a um. A descrição é do que roda hoje.

### 5.1 Agrupamento em réplicas

Revisto no processo 2.1. Ver 4.5.

### 5.2 Raridade e histórico do lugar

Revisto no processo 2.2. Ver 4.6.

### 5.3 Destaque e pontuação

Revisto no processo 2.3. Ver 4.7.

### 5.4 Lugar e distâncias

Revisto no processo 2.4. Ver 4.8.

### 5.5 Contexto de placas

Revisto no processo 2.5. Ver 4.9.

### 5.6 Ondas P e S na reconstituição

Revisto no passo 5.1 da etapa 5, em 02/12/2026 (D54).

**A pergunta.** Quando a onda de um terremoto chega a cada ponto da Terra? É o que a reconstituição desenha: dois anéis que crescem sobre o globo, e as estações que acendem quando a onda P chega. Antes, a tabela tinha sido escrita de memória, só para focos na superfície. Num tremor a 600 km, a onda P chegava às estações distantes um minuto antes do que a tela mostrava.

**Os dados.** As tabelas de tempos de percurso do modelo ak135 (Kennett, Engdahl e Buland, 1995).
- **O que trazem:** o tempo da primeira chegada das ondas P e S, de 0 a 125° de distância, para 17 profundidades do foco, de 0 a 700 km.
- **A vagarosidade:** para cada ponto, quantos segundos o tempo cresce por grau.
- **De onde vêm:** o original, em PostScript num servidor da Universidade Nacional da Austrália, não responde mais. A cópia em texto é a que o ObsPy usa para testar os próprios cálculos, os dele e os do TauP. A versão está fixada por commit, em `fixtures/ak135/`.

**O método.** O tempo em qualquer distância e profundidade sai das quatro entradas vizinhas da tabela.
- **Na distância:** interpolação de Hermite, que usa o tempo e a vagarosidade das duas linhas vizinhas.
- **Na profundidade:** interpolação linear entre as duas profundidades vizinhas.
- **O anel:** fica na distância em que o tempo calculado é igual ao tempo da cena. Antes de a onda chegar à superfície, não há anel. Num foco a 600 km, a onda P leva 70 s e a S, 127 s.
- **Sem profundidade informada,** a conta usa a superfície, e a legenda da ruptura diz isso: "O catálogo não registra a profundidade, então as ondas são calculadas como se o tremor fosse raso." No Arquivo, são 41 momentos, todos anteriores a 1975.

**Os parâmetros.**

| Parâmetro | Valor | Por quê |
|---|---|---|
| Distância máxima | 98° | A partir de uns 99°, as ondas contornam o núcleo e enfraquecem, e a vagarosidade fica constante. Até 98°, P e S são ondas diretas |
| Profundidades | 0 a 700 km, em 17 linhas | As da tabela publicada |
| Lacuna da onda S | De 26° a 49°, para focos de 300 a 700 km | A tabela publicada não tem essas linhas. A interpolação atravessa a lacuna usando a vagarosidade das pontas |
| Base | Reconstrução aproximada | É um modelo médio da Terra. Ele não inclui o achatamento da Terra nem a altitude das estações, que mudam o tempo em cerca de 1 s |

**Os limites.**
- **Só a primeira chegada de cada onda.** Fases refletidas e ondas que passam pelo núcleo ficam fora.
- **Perto de um foco raso,** no primeiro grau, a interpolação pode errar em cerca de 1 s.
- **As legendas** ainda seguem o tempo de um tremor raso. Num foco profundo, a frase sobre a onda P aparece antes de a onda chegar à superfície. Elas são refeitas no passo 5.2.

**A validação.**
- **Contra a tabela publicada:** cada valor é reproduzido exatamente.
- **Contra o TauP, fora das linhas:** P a 35° de um foco a 10 km dá 412,52 s, contra 412,51 s.
- **Erro da interpolação:** medido tirando metade das linhas. Com o dobro do espaçamento, fica em até 1,7 s na profundidade e em até 1 s na distância depois de 3°. No espaçamento real, fica abaixo disso.
- **A lacuna da onda S:** simulada numa profundidade que tem essas linhas, o erro fica em até 0,5 s.
- **Contra chegadas medidas pelo USGS:** três tremores escolhidos antes da medição, o maior raso, o maior intermediário e o maior profundo do mês de teste. Resíduo é o tempo observado menos o calculado.

| Tremor | Chegadas de P | ak135: mediana | ak135: até 3 s | Tabela antiga: mediana | Tabela antiga: até 3 s |
|---|---|---|---|---|---|
| Mar de Bering, foco a 10 km | 87 | −0,1 s | 97% | −1,6 s | 78% |
| Timor, foco a 132 km | 107 | 0,2 s | 99% | −15,2 s | 1% |
| Vanuatu, foco a 598 km | 169 | 0,1 s | 99% | −59,5 s | 0% |

- **O cálculo do próprio USGS** fica no mesmo nível: 97%, 99% e 99% das chegadas a até 3 s.
- **Ondas S:** o USGS quase não publica chegadas de S. Há uma só, em Timor, a 2,4 s.

![Vanuatu, foco a 598 km, 1 min 32 s depois da ruptura: a onda S ainda não chegou à superfície](revisao/capturas-etapa-5/ondas/comparar-vanuatu-90s.jpg)

![Vanuatu, 10 min depois: a onda P chega a 45 estações, e não a 33](revisao/capturas-etapa-5/ondas/comparar-vanuatu-600s.jpg)

**Como conferir.**
- `pnpm --filter @atlas/core test` confere a tabela linha a linha, o valor do TauP e as frentes.
- `node scripts/travel-times.ts` refaz `packages/core/src/ak135.ts` a partir das fixtures.
- `node scripts/travel-times.ts --check` refaz a comparação com as chegadas do USGS.

**As estações.** São as das redes IU, II, IC e G em 2024. A chegada a cada uma vem da mesma tabela, com a profundidade do foco, e o cartão diz que é estimativa: "Pela estimativa, a onda P já chegou a 3 das 164 estações sismológicas" (D44).

### 5.7 Estação Espacial

`orbit.ts` propaga a órbita pelo modelo SGP4 do `satellite.js`. O ponto e o rótulo somem juntos quando os elementos têm mais de 14 dias.

### 5.8 Arquivo

`pnpm engine archive` roda a detecção sobre o catálogo histórico até o início do ao vivo (31/10/2026). O início do ao vivo é o tremor mais antigo que chegou pelos feeds até 31 dias depois de acontecer, a janela mais longa deles. Revisões tardias de tremores antigos, trazidas pela consulta de atualização, ficam fora dessa conta e não encurtam o Arquivo (D53). São 10.746 momentos, todos encerrados, com o texto gerado e gravado na hora. O identificador é a data em UTC (`a-AAAAMMDDHHMM`). Quando dois momentos caem no mesmo minuto, todos os desse minuto ganham a posição no nome (`-38n142e`), então o identificador não depende da ordem. Antes de 1973 só existem tremores de 6,5 ou mais, e o texto conta as réplicas a partir daí. Depois, a partir de 4,5. Desde a D56, cada tremor do Arquivo tem a profundidade do foco, que o catálogo do USGS publica para todos, menos 47 anteriores a 1975. Com a profundidade, a regra "perto de cidade grande", que mede a distância até o foco (D40), passou a valer também no Arquivo: saíram 1.850 momentos de magnitude 4,5 a 5,9 que só entravam por ela, porque o foco estava a dezenas ou centenas de quilômetros abaixo da cidade. Nenhum momento de 7 ou mais saiu.

### 5.9 Roteiro da reconstituição

Revisto no passo 5.2 da etapa 5, em 02/12/2026 (D55), e de novo no mesmo dia, para quem nunca estudou sismologia (D65). Proposta e capturas em [revisao/etapa-5-roteiro.md](revisao/etapa-5-roteiro.md) e [revisao/reconstituicao-narrativa.md](revisao/reconstituicao-narrativa.md).

**A pergunta.** Como mostrar um acontecimento que dura de segundos a anos, sem esconder quanto o tempo foi comprimido, e com tempo para ler cada explicação?

**O método.** A reconstituição é um roteiro de capítulos, e cada capítulo é uma sequência de legendas. Cada legenda fica na tela o tempo de ser lida: 1 s mais 1 s a cada 16 letras, entre 4,5 e 10 s. A duração de cada capítulo é a soma das suas legendas. Cada capítulo liga esse trecho do tempo da tela a um trecho do tempo do tremor, com o seu próprio ritmo. A cena inteira é uma função do tempo da tela: o relógio, os anéis, as estações, as réplicas, a câmera e a legenda saem do ponto do roteiro. Por isso dá para pausar, voltar, avançar e arrastar o eixo sem que nada se perca.

| Capítulo | Legendas | Tempo do tremor | Ritmo |
|---|---|---|---|
| Antes | O contexto: o terremoto maior de que este é provável réplica, um tremor anterior na mesma área ou o último terremoto do mesmo tamanho | 45 s antes da ruptura | Constante |
| O terremoto | A ruptura, a profundidade e, conforme o caso, a espera da onda num foco profundo, a falta de profundidade no catálogo ou o tamanho da ruptura num terremoto de 8 ou mais | Até 12 s depois, até 6 s depois de a onda P chegar à superfície, ou até a soma das legendas, o que for maior. Nunca mais devagar que o relógio real | Constante |
| As ondas | A energia vira ondas; as ondas P; as ondas S; as estações; o enfraquecimento com a distância; o alcance em 14 minutos | Até a onda P chegar a 98° | Por marcos, acelerando de forma contínua, de cerca de 3 para 25 vezes |
| Réplicas | O que é uma réplica; que a ligação é uma estimativa; por que o relógio acelera | Até a última réplica, quando há réplicas depois da onda | Logarítmico |
| O enxame | No lugar de Réplicas, num enxame: o que é um enxame e que o agrupamento é uma estimativa | Até o último tremor do enxame | Logarítmico |
| Depois | A maior réplica, ou o que os registros reais permitem saber; os avisos de catálogo antigo, de sequência em andamento ou de réplica provável | Parado no fim | Parado |

A reconstituição dura de 74 s (um terremoto sem réplicas) a 110 s (um grande terremoto antigo, com réplicas).

**O ritmo por marcos.** O capítulo das ondas passa por um marco a cada legenda. Cada marco é o maior de três instantes: o fenômeno que a legenda explica (a onda P a 3° do epicentro, quando ganha rótulo; a onda S a 3°; a primeira estação alcançada; a onda P a 25°; a onda P a 50°), uma curva de aceleração de base e o marco anterior somado ao avanço da curva. Assim, uma legenda nunca explica algo que ainda não está no globo, e o relógio nunca para entre duas legendas. Entre os marcos, a interpolação é monotônica (PCHIP), sem saltos de velocidade. O ritmo por marcos fica em `packages/core/src/timeline.ts` e serve a qualquer categoria.

**Por que logarítmico.** Pela lei de Omori, o número de réplicas cai mais ou menos com o inverso do tempo. Num relógio logarítmico, elas chegam num ritmo quase constante. Com os primeiros 3 dias, como se pensou antes, o capítulo de Sanriku (1933) ficaria vazio, e o de Tōhoku mostraria 990 das 4.574 réplicas.

**O que diz quanto o tempo foi comprimido.**
- **O relógio grande** mostra o tempo desde a ruptura e diz de que lado está: "00:05:03 · após o terremoto" ou "21 meses · após o terremoto". A data e a hora exatas continuam no relógio do canto. O cartão, a bandeira do eixo e o relógio do canto saem do mesmo instante.
- **A linha de ritmo,** logo abaixo, diz a velocidade em palavras: "Tempo real", "Reprodução acelerada · 24×" ou "Cada segundo da reprodução representa 5 dias".
- **A legenda das réplicas** explica por que o relógio acelera.

**A apresentação progressiva.** Cada elemento entra quando a legenda o apresenta. O rótulo de cada onda aparece com a sua legenda, com o mesmo traço do anel (traços longos para a P, pontilhado para a S), e fica na cor de destaque enquanto a legenda fala dela. As estações aparecem com a legenda delas, e só então surge a linha "Estima-se que as primeiras ondas já tenham alcançado 45 das 164 estações de monitoramento sísmico". O espaço dessa linha fica reservado, para o cartão não pular.

**As réplicas na tela.** As que chegaram nos últimos 0,3 s de tela aparecem com o anel do tremor. As antigas ficam como um ponto pequeno e fraco, e o pontilhado desenha a zona de ruptura. O contador usa a mesma regra do texto e termina no mesmo número. Ele diz "prováveis réplicas" e leva a marca de dado calculado, porque a ligação com o terremoto principal vem do método (4.5).

**Os controles.**
- **O botão principal** alterna entre Pausar, Continuar e Reproduzir novamente. Enquanto a câmera voa para o começo, ele fica desligado, e a linha de ritmo diz "Preparando a reconstituição".
- **Anterior e Próximo** saltam de capítulo.
- **A barra de espaço** pausa e continua.
- **Arrastar o eixo** leva a cena para aquele ponto, e a câmera continua seguindo a onda.
- **Arrastar o globo** solta a câmera, que fica onde a pessoa deixou, e a cena continua (O8).
- **Com movimento reduzido,** a reconstituição vira um quadro fixo por legenda, com o tempo de leitura dela e corte seco.
- **A legenda das bases e as ações** ("Explorar o acontecimento", "Voltar") aparecem com a cena parada.

**Os limites.**
- **A duração da ruptura** não é calculada. Num terremoto de 8 ou mais, raso, a legenda diz que a ruptura avança por mais de cem quilômetros e que as ondas partem de onde ela começou.
- **As estações** são as de hoje. Num terremoto antigo, a legenda diz quantas já funcionavam, ou que ainda não existiam, e fala no condicional.
- **No celular,** o nome "o terremoto" pode sumir do eixo quando o capítulo é curto demais para o rótulo, e a bandeira do eixo mostra só o tempo.
- **As luzes da noite** são as de 2016, também nos tremores antigos.

**A validação.**
- **Testes:** o roteiro, o ritmo por marcos, o tempo de leitura de cada legenda, a ordem das explicações, cada legenda depois do seu fenômeno, os casos raso, profundo, sem profundidade, grande, antigo, em andamento, réplica provável e enxame, o contador e a linha das estações.
- **No Chrome sem janela,** o cartão e a bandeira do eixo mostraram o mesmo tempo em todas as amostras, tocando, pausando, saltando capítulo, arrastando o eixo, abrindo um link e reproduzindo de novo.

### 5.10 Pacote da reconstituição

Feito no passo 5.3 da etapa 5, em 02/12/2026 (D57). Formato 2 desde a D65.

**A pergunta.** Como fazer a mesma cena sair igual hoje, amanhã e em qualquer aparelho, para poder ser linkada e virar imagem?

**O método.** O motor monta, para cada momento, um pacote com tudo o que a cena precisa e que não depende da tela.
- **O tremor principal:** hora, posição, profundidade e magnitude.
- **O roteiro:** os capítulos, com o começo, o fim e o ritmo de cada um (5.9).
- **As legendas:** cada uma com o ponto do roteiro em que começa e o que ela apresenta (a onda P, as estações, as réplicas), para a cena mostrar cada elemento na hora certa.
- **A rede de estações:** quantas existem hoje e quantas já funcionavam no dia do tremor, pela data de início de cada uma.
- **A regra do contador de réplicas:** a mesma magnitude mínima do texto.
- **Os tremores do momento:** com a base observada.
- **As estações:** com a chegada estimada da onda P, pela tabela do ak135 e com a profundidade do foco, com a base de reconstrução aproximada.
- **As versões:** dos métodos e dos dados, as mesmas da descrição gravada.

A câmera fica fora do pacote, porque depende do tamanho da tela.

**Como funciona.**
- **O fim do roteiro** vem do último tremor do momento, e não do relógio do computador. Por isso o pacote de um momento encerrado não muda com o tempo.
- **A versão** é um resumo do conteúdo e das versões dos métodos e dos dados. Muda quando algo muda: uma réplica nova num momento em andamento, um método novo ou o catálogo atualizado.
- **O site** pede o pacote em `/moments/:id/replay` e toca a cena a partir dele.

**Os limites.**
- **O pacote de Tōhoku** tem 473 KB sem compressão, por causa dos 4.631 tremores. Em produção, a resposta sai comprimida.
- **No Arquivo,** o pacote é montado a cada pedido, e o cache de um dia evita repetir o trabalho.

**A validação.**
- **Testes:** o pacote não depende da ordem dos tremores e termina no último deles. Ele dá as mesmas legendas que a cena e declara as bases. A versão muda quando o método do texto muda.
- **Nos quatro momentos de referência,** o pacote saiu igual byte a byte em duas leituras e depois de reiniciar o motor.

### 5.11 Link da cena

Feito no passo 5.4 da etapa 5, em 02/12/2026 (D58). Proposta e capturas em [revisao/etapa-5-link.md](revisao/etapa-5-link.md).

**A pergunta.** Como mandar para alguém o instante exato de uma reconstituição, e não só o momento?

**O formato.** `?momento=a-201103110546&instante=300&camera=142.37,38.30,4200,-18,50`.
- **`instante`:** os segundos desde a ruptura, inteiros, também negativos. É o tempo do tremor, e não a posição no roteiro, para o link continuar valendo se o roteiro mudar de duração.
- **`camera`:** só aparece quando a pessoa arrastou o globo. Leva longitude, latitude, distância em quilômetros, rumo e inclinação.
- **Valores inválidos** são ignorados.

**Como funciona.**
- **O código:** a leitura e a escrita do link ficam em `packages/core/src/link.ts`, e servem a qualquer categoria.
- **Ao abrir o link,** a reconstituição para naquele instante, porque a cena é uma função do tempo (5.9): basta achar o ponto do roteiro.
- **"Copiar link"** copia o endereço da cena. O endereço da página também acompanha a cena parada, sem criar entradas no histórico.

**Os limites.**
- **Só o instante e a câmera:** o link não guarda o tamanho da tela. A mesma câmera pode enquadrar um pouco diferente num celular.
- **Um momento em andamento** pode ganhar réplicas depois. O link abre o mesmo instante, mas o contador e o fim do roteiro podem ter mudado.

**A validação.**
- **Testes:** ida e volta do link, os parâmetros antigos que somem e os valores inválidos.
- **No Chrome sem janela:**
  - abertos em T − 20 s, T + 5 min, T + 10 min com câmera e T + 15 dias;
  - copiado e aberto de novo, o link voltou a T + 00:12:59.

### 5.12 Imagem de compartilhamento

Feito no passo 5.5 da etapa 5, em 02/12/2026 (D59). Proposta e capturas em [revisao/etapa-5-imagem.md](revisao/etapa-5-imagem.md).

**A pergunta.** O que aparece quando alguém cola o link de um momento numa conversa?

**O método.** Uma Prancha de 1200 × 630, desenhada no servidor pelo gerador de imagens do próprio Next.js, a partir do momento e do pacote da reconstituição (5.10).
- **À esquerda,** um disco do globo de 28° em volta do epicentro, nas cores da Prancha, com o epicentro e as réplicas já ocorridas.
- **À direita,** a linha de cima, o título, a abertura, a magnitude e a profundidade.
- **No rodapé,** as fontes: o USGS, o Natural Earth e, com anéis, o ak135.
- **Com `instante` no link,** os anéis das ondas, o relógio e a legenda daquele ponto.
- **A página** `/?momento=…` tem as etiquetas Open Graph e o cartão grande do Twitter/X apontando para a imagem.

**Os dados.**
- **O mapa:** o Natural Earth do projeto, simplificado em 0,08° por `scripts/land.ts` (`apps/web/src/identity/land.json`, 277 KB, só no servidor).
- **A projeção:** a do globo, com o recorte feito na esfera, para nada do lado de trás aparecer.
- **As fontes:** as três da identidade, em TTF estático (`apps/web/src/identity/fonts/og/`, via `scripts/fixtures.ts`), porque o gerador não lê WOFF2.

**Os limites.**
- **O mapa é um esquema:** ilhas muito pequenas somem.
- **Nos tremores rasos,** os anéis só cabem no disco nos primeiros 6 minutos.
- **Os aplicativos de mensagem** só leem endereços públicos. A conferência neles fica para a publicação.

**A validação.**
- **Mesma imagem:** o mesmo pedido gera a mesma imagem byte a byte, no desenvolvimento e no build de produção.
- **Um leitor de cartões local,** montado só com as etiquetas da página, mostrou as três prévias certas.
- **Testes:** a projeção e o recorte do mapa.

### 5.13 Busca geográfica

Feita depois da etapa 5, em 02/12/2026 (D62). Proposta e capturas em [revisao/busca.md](revisao/busca.md).

**A pergunta.** Como chegar aos momentos de um lugar pelo nome, sem precisar achá-lo no globo?

**O que se busca.**
- **Países:** os 239 contornos do Natural Earth, com o nome em português do Brasil.
- **Mares e oceanos:** os 182 nomes do Natural Earth.
- **Cidades:** as 31.803 do GeoNames, de 15 mil habitantes ou mais.
- **A busca** ignora acentos e maiúsculas e acha o começo de qualquer palavra. Mostra até 8 lugares: até 3 países, 3 mares e 5 cidades, com países e mares primeiro.

**Quais momentos são de um lugar.** Esta conta é **calculada**.
- **Um país** reúne:
  - os momentos cujo país, na linha de cima do cartão, é ele. É o país da cidade de referência, por isso Tōhoku é do Japão, mesmo com o epicentro no mar;
  - os momentos sem país, quando o país de costa mais próxima fica a até 300 km.
- **Territórios desenhados como parte de outro país,** como Guadalupe e Reunião, entram no país do contorno, a França.
- **Um mar** reúne os momentos com epicentro dentro dos limites dele.
- **Uma cidade** usa o raio de 300 km de sempre.
- **Onde fica a conta:** o código do país de cada momento do Arquivo é gravado na montagem (`archive_moment.country_code`). Nos momentos ao vivo, a mesma regra é aplicada na hora da leitura.

**Os números do Arquivo.**
- **Com país:** 9.530 dos 10.746 momentos. Desses, 8.020 pelo cartão e 1.510 pela costa.
- **Sem país:** 1.216, que só aparecem buscando o mar ou o oceano.

**O enquadramento.**
- **O centro e o raio** saem dos contornos, na esfera, por isso países que cruzam 180°, como Fiji, não giram o globo.
- **Partes pequenas e distantes** ficam fora do enquadramento: só contam as partes com pelo menos 20% da área da maior. O Alasca entra, e o Havaí não.
- **A distância da câmera** vem do raio e da área livre da tela, ao lado do painel ou acima dele no celular.

**O contorno.** O país escolhido ganha uma linha fina e clara, desenhada por cima da noite. Vão só as bordas externas. O maior contorno, o do Canadá, tem 151 KB, ou 48 KB comprimido.

**Os limites.**
- **Mares entre dois países:** um momento sem país vai só para a costa mais próxima.
- **Os limites dos mares** no Natural Earth são aproximados. O Mar das Filipinas, por exemplo, chega ao sul do Japão.
- **Estados e províncias** não entram, porque pediriam dados novos.
- **O lugar não vai para o endereço** da página.

**A validação.**
- **Testes:** a busca, o enquadramento, a regra da costa, os territórios e o filtro do site.
- **A lista de revisão de 30 dias** ficou igual.
- **A sonda de 10 s** no build de produção deu 60 quadros por segundo com o Japão escolhido.

## 6. Adiado

Estes processos existem no código, com os testes rodando, mas não aparecem para quem usa. Nada foi apagado.

| Processo | Por que saiu | O que falta para voltar | Onde está |
|---|---|---|---|
| Enxames | Dos 3 que entraram no destaque em novembro, um era a atividade normal de uma placa a 175 a 250 km sob a Argentina, e os outros dois não foram conferidos | Só tremores rasos, taxa de fundo sem réplicas e casos conferidos (R8). A detecção continua classificando, e a lista de revisão mostra os candidatos à parte | `classifyCluster`, `strongestBurst` e `RULES.publishSwarms` em `detect.ts` |
| População e raio de percepção | Inflava com bairros, zerava com a profundidade e usava a população de hoje em 1906 (N3, N6) | Fonte de população com data (GHS-POP) e uma equação de intensidade (R10) | Removidos no processo 2.3. A detecção usa a maior cidade perto do foco, só por dentro (4.7) |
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
| Câmera | MapLibre move a câmera | Voos em arco de grande círculo, deriva, enquadramentos por cena (`packages/core/src/camera.ts`, `apps/web/src/vigilia/director.ts`) |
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
7. **Tela.** `apps/web/src/vigilia/Vigilia.tsx` desenha o globo sem esperar o motor, lê `/now` a cada 60 s, desenha os tremores e os momentos no globo (`engines/maplibre/engine.ts`) e no eixo de luz (`vigilia/ui/LightAxis.tsx`), e abre cartões, Prancha, reconstituição e Arquivo (`vigilia/ui/Panels.tsx`, `DecadeAxis.tsx`). O endereço acompanha o momento aberto (`?momento=`). Com `?momento=` no endereço, o servidor manda o cartão do momento já preenchido no HTML, para o texto aparecer antes do globo (D60). No fim da Prancha, "Antes, nesta área" lista os maiores do Arquivo num raio de 300 km, anteriores ao momento (`/archive/list?mode=place&before=`). Folhear guarda o percurso, que "Prancha anterior" e o voltar do navegador desfazem. As páginas de leitura ficam em `apps/web/src/app/momentos/` e `app/fichas/`.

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
- **Período de retorno:** tempo médio entre tremores daquele tamanho ou maiores, naquela área. O Atlas usa o limite inferior, com 90% de confiança.
- **Tremor principal:** o maior de um grupo. Na conta de raridade, cada sequência entra uma vez, por ele.
- **Foco ou hipocentro:** o ponto, em profundidade, onde a ruptura começou. O epicentro é o ponto da superfície logo acima.
- **Significância do USGS:** um número que soma magnitude, alerta PAGER e relatos de quem sentiu. Acima de 600, o USGS chama o tremor de significativo.
- **PAGER:** o sistema do USGS que estima o impacto de um terremoto e dá um alerta de cor: verde, amarelo, laranja ou vermelho.
- **Completude do catálogo:** a menor magnitude a partir da qual o catálogo registra todos os tremores. Muda com o lugar e com a época.
- **Lei de Gutenberg e Richter:** para cada tremor de magnitude M há cerca de dez de magnitude M − 1.
- **Lei de Båth:** a maior réplica costuma ser cerca de 1,2 ponto menor que o principal.
- **Janela de Gardner e Knopoff:** a distância e o tempo, crescentes com a magnitude, dentro dos quais um tremor menor é tratado como réplica de um maior.
- **Comprimento de ruptura:** o tamanho do trecho de falha que se rompe num terremoto. Num M9, centenas de quilômetros.
- **Flinn-Engdahl:** divisão do mundo em 757 regiões com nome, usada pelos centros sismológicos.
- **PAGER:** sistema do USGS que estima impacto e dá um alerta verde, amarelo, laranja ou vermelho.
- **DYFI ("Did You Feel It?"):** formulário do USGS em que as pessoas contam se sentiram um tremor.
- **Congelado:** momento parado há mais de 3 dias, que não muda mais de grupo nem de tipo.
- **Retirado:** momento que deixou de existir porque outro ficou com os tremores dele.
