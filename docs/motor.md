# O motor

O motor é um processo Node que busca terremotos no USGS e no EMSC, grava a resposta bruta em disco, normaliza, guarda no Postgres e detecta momentos. São as etapas 1 a 4 da [fase 1](fase-1.md).

## Como rodar

```bash
pnpm db:up
```

Sobe o Postgres com PostGIS em Docker, só na sua máquina, na porta 54329.

```bash
pnpm engine collect
```

Cria as tabelas se faltarem, começa a coletar e abre o estado em `http://127.0.0.1:4310/status`. Para parar, Ctrl+C.

| Comando | O que faz |
|---|---|
| `pnpm engine collect --once` | Busca cada endpoint uma vez e sai |
| `pnpm engine status` | Quantos eventos, revisões e capturas há, e a última busca de cada endpoint |
| `pnpm engine replay` | Refaz o catálogo só a partir das capturas gravadas, sem banco, e mostra a assinatura. Aceita `--from=AAAA-MM-DD` e `--to=AAAA-MM-DD` |
| `pnpm engine verify` | Compara a assinatura do replay com a do banco. Sai com erro se forem diferentes |
| `pnpm engine rebuild` | Apaga as tabelas de eventos e as reconstrói a partir das capturas gravadas |
| `pnpm engine serve` | Só serve a leitura (estado, observações e momentos com texto), sem coletar |
| `pnpm engine archive` | Roda a detecção uma vez sobre o catálogo histórico (1900 a 28/11/2026) e grava os momentos do Arquivo. Leva cerca de 30 s |
| `pnpm engine backfill` | Busca os últimos 30 dias das duas fontes de uma vez, como capturas |
| `pnpm engine detect` | Roda a detecção sobre o banco, guarda os momentos e mostra os dos últimos 3 dias |
| `pnpm engine report` | Escreve a lista de 30 dias para revisão. Com `--source=fixtures` usa os dados salvos no repositório; com `--out=ARQUIVO` grava em arquivo |
| `pnpm engine migrate` | Só aplica as migrações |
| `pnpm db:down` | Desliga o banco. Os dados ficam no volume `atlas-db` |

## O caminho de um dado

1. **Coleta.** Quatro endpoints, cada um no seu ritmo:

   | Fonte | Endpoint | Ritmo | O que traz |
   |---|---|---|---|
   | USGS | `all_hour` | 1 min | Tremores da última hora |
   | USGS | `all_day` | 15 min | Tremores das últimas 24 horas, para pegar revisões |
   | EMSC | `last_hour` | 1 min | Tremores da última hora |
   | EMSC | `last_day` | 15 min | Tremores das últimas 24 horas |

2. **Gravação.** Antes de qualquer processamento, a resposta vai para `var/captures/AAAA-MM-DD/`, comprimida, com uma linha no `index.jsonl` do dia: fonte, endpoint, endereço, instante, código da resposta, tamanho e hash. Corpo igual ao anterior do mesmo endpoint não é gravado de novo; a linha aponta para o arquivo que já existe. A pasta `var/` não vai para o repositório.
3. **Normalização.** Cada fonte vira o mesmo formato de observação: instante, posição, profundidade, magnitude, tipo, lugar, agência, estado da revisão e os extras do USGS (relatos, sinal de tsunami, alerta).
4. **Catálogo.** Uma observação nova abre a revisão 1. Se a fonte muda um campo, abre-se outra revisão, com a lista do que mudou. Uma versão mais antiga do que a guardada é ignorada.
5. **Banco.** Cada captura entra numa transação: a captura, as observações tocadas e as revisões.

Os passos 3 e 4 são funções puras em `packages/domain`, sem rede nem banco. Por isso o replay das capturas dá sempre o mesmo catálogo, e o banco pode ser conferido contra ele.

## O que fica no banco

| Tabela | Conteúdo |
|---|---|
| `capture` | Uma linha por busca, com o hash e o arquivo gravado |
| `observation` | O estado atual de cada evento de cada fonte, com posição geográfica indexada |
| `observation_revision` | Toda revisão, com os campos que mudaram e a captura de onde veio |

Um mesmo terremoto aparece duas vezes em `observation`, uma por fonte. A fusão acontece na detecção, sem alterar as observações.

| Tabela | Conteúdo |
|---|---|
| `moment` | O estado atual de cada momento, com a nota, o estágio e se entra no feed |
| `moment_revision` | Cada versão de cada momento |

## A detecção

Roda sobre os últimos 37 dias do banco, a cada 5 minutos enquanto o `collect` está no ar, ou na hora com `pnpm engine detect`. É uma função pura em `packages/domain`: as mesmas observações e a mesma hora dão sempre os mesmos momentos.

1. **Fusão.** Uma observação do USGS e uma do EMSC viram o mesmo evento quando estão a menos de 60 s, 100 km e 0,5 de magnitude. Havendo as duas, valem os números do USGS.
2. **Agrupamento.** Eventos de magnitude 2,5 ou mais são ligados pelas janelas de espaço e tempo de Gardner e Knopoff (1974): um tremor entra no grupo de outro maior se estiver dentro da janela dele, até 14 dias antes ou até o fim da janela depois.
3. **Sequência ou enxame.** O grupo é uma sequência quando o maior tem magnitude 5 ou mais, pelo menos 5 réplicas e fica 0,5 ou mais acima da média dos três seguintes. É um enxame quando nenhum domina e existe uma janela de 1, 3 ou 7 dias com 5 ou mais tremores parecidos, numa contagem que o histórico do lugar tornaria improvável (menos de 1 em 10 mil, por Poisson).
4. **Notável.** Um tremor fora de grupo vira momento por três motivos, que podem se somar: forte (magnitude 6 ou mais), raro ali (um igual a cada 5 anos ou mais na região) ou perto de gente (magnitude 4,5 ou mais com 500 mil pessoas no raio em que se sente).
5. **Nota.** Intensidade × raridade × exposição × confiança, de 0 a 1. Cada momento guarda os números que entraram na conta.
6. **Feed.** Por dia entram no máximo 4 notáveis, 2 sequências e 2 enxames, os de maior nota, acima de 0,05.
7. **Ciclo de vida.** Candidato (uma fonte só, ainda preliminar), confirmado, em andamento (grupo com tremor nas últimas 48 h), encerrado e revisado (mudou depois de encerrado). O momento mantém a identidade enquanto cresce.

De onde vêm os números de contexto:

| Dado | Arquivo | Origem |
|---|---|---|
| Frequência de tremores por lugar | `fixtures/usgs/seismicity-m45-1973-2026.json` | 294.522 tremores de 4,5 ou mais do catálogo do USGS, de 1973 a 28/11/2026, contados em células de 1°. Refeito por `node scripts/seismicity.ts` |
| Cidades e população | `fixtures/geonames/cities15000.json` | 34.251 cidades com 15 mil habitantes ou mais, do GeoNames (CC BY 4.0). Refeito por `node scripts/cities.ts` |

## O texto de cada momento

O motor monta o texto quando alguém pede um momento, em `GET /moments/:id`, e guarda o resultado na memória até o momento mudar. A lista com títulos fica em `GET /moments`.

O texto sai de `describeMoment`, em `packages/domain`. Primeiro são calculados os fatos, cada um com a sua base. Depois os modelos de frase usam só esses fatos. Um teste confere que todo número do texto existe nos fatos.

| O que o texto diz | Base | De onde vem |
|---|---|---|
| Magnitude, profundidade, réplicas, relatos de quem sentiu, indicador de tsunami | Observado | USGS e EMSC |
| Onde fica, em relação à cidade de 15 mil habitantes ou mais mais próxima no mesmo país, e o mar | Calculado | GeoNames, países e mares do Natural Earth |
| Hora local, luz do Sol, pôr ou nascer do Sol | Calculado | Fuso da cidade mais próxima e posição do Sol |
| O último tremor tão forte num raio de 300 km, ou que não houve nenhum | Calculado | Catálogo do USGS: magnitude 6,5 ou mais de 1900 a 1972, e 4,5 ou mais de 1973 a 28/11/2026 |
| Fronteira de placas mais próxima e o tipo dela | Calculado | Modelo PB2002 (Bird, 2003) |
| Gente que mora no raio em que o tremor costuma ser sentido | Reconstrução aproximada | Raio estimado pela magnitude e cidades do GeoNames |

Os dados ficam em `fixtures/geonames`, `fixtures/naturalearth`, `fixtures/pb2002` e `fixtures/usgs/history.json.gz`, e são refeitos por `node scripts/context-data.ts`.

As páginas do site em `/momentos` e `/fichas` leem o motor em `ENGINE_URL` (padrão `http://127.0.0.1:4310`). Sem o motor no ar, a página avisa e mostra o comando.

## O que a tela principal lê

A tela principal (`/`) fala com o motor por uma rota do site, `/api/motor`, que só repassa estas leituras:

| Leitura | O que traz |
|---|---|
| `GET /now` | Tremores das últimas 27 horas, já juntando as duas fontes; os momentos do feed das últimas 24 horas; e o maior momento do arquivo que aconteceu neste dia do ano |
| `GET /moments/:id` | O momento com o texto. Ids que começam com `a-` são do Arquivo |
| `GET /archive/points` | Todos os momentos do Arquivo acima de uma magnitude, só com posição, data, tipo e nota |
| `GET /archive/list` | Até 12 momentos do Arquivo com título: os maiores, os de um ano, os de um dia do ano ou os de um lugar (300 km) |

O Arquivo vem da tabela `archive_moment`, preenchida por `pnpm engine archive`. São 18.421 momentos desde 1900. De 1900 a 1972 o catálogo usado só tem magnitude 6,5 ou mais, então nesse período quase tudo vira notável, e réplicas pequenas não aparecem. O catálogo histórico não traz profundidade nem relatos de quem sentiu.

## A base de cada coisa

As observações são **observadas** (D16): veio de uma fonte, com o instante em que a fonte atualizou, o instante em que buscamos e o estado da revisão. O EMSC não informa estado de revisão no serviço em tempo real, então tudo dele entra como preliminar.

Num momento, a magnitude, o lugar e as contagens são observados. A frequência histórica, a população no raio, a nota e o estágio são **calculados**, com o método descrito acima.

## Limites conhecidos

- **Evento apagado pela fonte.** Os feeds de resumo do USGS só deixam de listar o evento. O motor hoje não percebe a remoção; o evento fica no banco com a data em que foi visto pela última vez.
- **Raridade grosseira.** A frequência vem de células de 1° num raio de 200 km e, abaixo de magnitude 4,5, é extrapolada. Serve para ordem de grandeza, não para afirmar "o primeiro desde tal ano". Essa frase precisa da busca no catálogo, que é da etapa 3.
- **População só de cidades.** Vilas com menos de 15 mil habitantes não contam. Santorini aparece com exposição zero.
- **Nomes de cidade como no GeoNames.** Os países saem em português do Brasil. Só cerca de 50 cidades grandes têm o nome brasileiro, numa lista conferida à mão. As outras ficam com o nome local, como Irákleion.
- **Cidade de referência distante.** Fora das cidades de 15 mil habitantes ou mais, a referência pode ficar a centenas de quilômetros: o tremor do Yukon fica a 348 km de Whitehorse, e o USGS cita Watson Lake, a 53 km.
- **Sem agendador.** O ritmo é um temporizador dentro do processo. O `pg-boss`, previsto no plano, entra quando houver tarefa de verdade, como preencher o arquivo histórico.
- **Sem autenticação na leitura.** O endereço de estado só escuta em `127.0.0.1`.
- **Fontes.** USGS: domínio público. EMSC: CC BY 4.0, exige crédito. Conferido em 30/11/2026.
