# O motor

O motor é um processo Node que busca terremotos no USGS e no EMSC, grava a resposta bruta em disco, normaliza, guarda no Postgres, detecta momentos e grava o texto de cada um. São as etapas 1 a 4 da [fase 1](fase-1.md), com as correções da onda 1 da revisão. Os métodos estão explicados em [como-funciona.md](como-funciona.md).

## Como rodar

```bash
pnpm db:up
```

Sobe o Postgres com PostGIS em Docker, só na sua máquina, na porta 54329.

```bash
pnpm engine collect
```

Cria as tabelas se faltarem, aplica capturas que ficaram em disco sem chegar ao banco, começa a coletar e abre o estado em `http://127.0.0.1:4310/status`. Roda a detecção 20 s depois de começar e a cada 5 minutos. Num banco vazio, busca antes os últimos 30 dias. Depois da primeira detecção, remonta o Arquivo se ele não existe ou foi montado com outros métodos ou outros dados de contexto (D63). A montagem e a atualização mensal do catálogo rodam num processo à parte (D64). Com um bucket configurado, faz a cópia de segurança uma vez por dia, e num banco vazio com `ATLAS_RESTORE` restaura do bucket em vez de buscar os 30 dias (D64). Para parar, Ctrl+C: o coletor espera as buscas e a detecção em andamento antes de fechar o banco.

| Comando | O que faz |
|---|---|
| `pnpm engine collect --once` | Busca cada endereço uma vez e sai |
| `pnpm engine status` | Quantos eventos, revisões e capturas há, a última busca de cada endereço e, no fim, se a coleta está em dia. Com algum endereço atrasado, lista os atrasados e sai com código 1 (D50). Também diz até quando vai o catálogo histórico, e sai com código 1 se ele tiver mais de 45 dias (D56) |
| `pnpm engine replay` | Refaz o catálogo só a partir das capturas gravadas, sem banco, e mostra a assinatura. Aceita `--from=AAAA-MM-DD` e `--to=AAAA-MM-DD` |
| `pnpm engine verify` | Compara o banco com o replay das capturas em três partes: catálogo, lista de capturas e lista de revisões. Sai com erro se alguma for diferente |
| `pnpm engine rebuild` | Apaga as observações e as reconstrói a partir das capturas gravadas. Os momentos ficam, e a próxima detecção os reconcilia |
| `pnpm engine serve` | Só serve a leitura, sem coletar |
| `pnpm engine archive` | Roda a detecção uma vez sobre o catálogo histórico, até o início do ao vivo, e grava os momentos do Arquivo com o texto e o país de cada um, para a busca geográfica (D62). Leva cerca de 17 s |
| `pnpm engine backup` | Faz a cópia de segurança no bucket agora: capturas novas, retrato dos momentos e catálogo (D64) |
| `pnpm engine restore` | Restaura um banco vazio a partir do bucket: capturas, momentos e catálogo. Aceita `--snapshot=moments/…json.gz`. Detalhes em [publicacao.md](publicacao.md), seção 2.3 |
| `pnpm engine catalog` | Atualiza o catálogo histórico: baixa de novo do ComCat os anos dos últimos 60 dias, refaz `fixtures/usgs/history.json.gz` até hoje, com a profundidade, e remonta o Arquivo. O coletor faz o mesmo sozinho quando o catálogo passa de 31 dias (D56) |
| `pnpm engine backfill` | Busca os últimos 30 dias das duas fontes de uma vez, como capturas |
| `pnpm engine detect` | Roda a detecção sobre o banco, grava o que mudou e mostra os momentos dos últimos 3 dias |
| `pnpm engine report` | Escreve a lista de 30 dias para revisão, sem gravar nada. Com `--source=fixtures` usa os dados salvos no repositório; com `--out=ARQUIVO` grava em arquivo (caminho absoluto, porque o comando roda dentro de `apps/engine`) |
| `pnpm engine migrate` | Só aplica as migrações |
| `pnpm db:down` | Desliga o banco. Os dados ficam no volume `atlas-db` |

**Leituras que resistem a uma queda do banco.** As leituras (`select`) tentam de novo até 4 vezes, com espera de 0,5, 1 e 1,5 s, quando a conexão cai ou o Postgres está em recuperação. As escritas nunca são repetidas (D49).

**Um escritor por vez.** `collect`, `detect`, `backfill` e `rebuild` seguram uma trava no Postgres (`pg_try_advisory_lock`). Se um deles estiver rodando, os outros avisam e saem. `archive` tem a sua própria trava. `report`, `verify`, `status` e `serve` só leem.

**Versão do Node.** Fixada em `.nvmrc`. Os nomes de países, a formatação de números e os fusos históricos vêm do ICU do Node, e o texto gravado guarda a versão usada.

**Variáveis de ambiente.**

| Variável | Para quê |
|---|---|
| `DATABASE_URL` | Endereço do Postgres. Padrão: o banco local do Docker |
| `ENGINE_PORT` | Porta da API. Sem ela, vale a `PORT`, que a Railway define. Padrão 4310 |
| `ENGINE_HOST` | Onde a API atende. Padrão `127.0.0.1`. Na Railway, `::` (D63) |
| `ENGINE_SECRET` | Quando definida, a API só responde a pedidos com o cabeçalho `x-atlas-key` igual a ela. O site manda o cabeçalho quando a mesma variável existe do lado dele. `/live` e `/health` respondem sem ela. Obrigatória com o motor publicado |
| `ATLAS_DATA_DIR` | Pasta das capturas e do cache do ComCat. Padrão `var/` |
| `BUCKET`, `ACCESS_KEY_ID`, `SECRET_ACCESS_KEY`, `ENDPOINT`, `REGION` | O bucket S3 das cópias de segurança. Sem eles, não há cópia (D64) |
| `ATLAS_BACKUP` | `off` desliga a cópia diária. Usado nos testes de restauração, para não escrever no bucket de produção |
| `ATLAS_RESTORE` | `latest` ou a chave de um retrato. Num banco vazio, o coletor restaura do bucket em vez de buscar os 30 dias |
| `ATLAS_ARCHIVE_REBUILD` | `1` força a remontagem do Arquivo no boot |
| `ATLAS_ARCHIVE_INLINE` | `1` monta o Arquivo e atualiza o catálogo dentro do processo do coletor, como antes da D64 |
| `ATLAS_CATALOG_DIR` | Pasta do catálogo histórico (`usgs/history.json.gz`). Padrão `fixtures/`. Fora dela, o motor copia o catálogo do repositório quando a pasta está vazia ou tem um catálogo mais antigo, e a atualização mensal grava ali (D63) |
| `ENGINE_USER_AGENT` | Como o motor se apresenta às fontes. Padrão `quake-collector/0.1` |

A Railway, as variáveis da Vercel, o custo e as cópias de segurança estão em [publicacao.md](publicacao.md).

## O caminho de um dado

1. **Coleta.** Cinco endereços, cada um no seu ritmo:

   | Fonte | Endereço | Ritmo | O que traz |
   |---|---|---|---|
   | USGS | `all_hour` | 1 min | Tremores da última hora |
   | USGS | `all_day` | 15 min | Tremores das últimas 24 horas |
   | USGS | `updated` | 1 h | Tremores de magnitude 2 ou mais dos últimos 60 dias revisados ou apagados desde a última resposta boa, com 10 minutos de folga |
   | EMSC | `last_hour` | 1 min | Tremores da última hora |
   | EMSC | `last_day` | 15 min | Tremores das últimas 24 horas |

2. **Gravação.** Antes de qualquer processamento, a resposta vai para `var/captures/AAAA-MM-DD/`, comprimida, com uma linha no `index.jsonl` do dia: fonte, endereço, URL, instante, código da resposta, tamanho e hash. Corpo igual ao anterior do mesmo endereço não é gravado de novo. A pasta `var/` não vai para o repositório.
3. **Aplicação em ordem.** As capturas entram no banco na ordem em que foram gravadas. Se o banco falha, elas esperam numa fila e são aplicadas quando ele volta, na mesma ordem. Na partida, o coletor aplica o que está em disco e não chegou ao banco.
4. **Normalização.** Cada fonte vira o mesmo formato de observação. Um tremor apagado pelo USGS vira uma revisão do tipo `deleted`, que deixa de contar como terremoto.
5. **Catálogo.** Uma observação nova abre a revisão 1. Se a fonte muda um campo, abre-se outra revisão, com a lista do que mudou. Uma versão mais antiga do que a guardada é ignorada.

Os passos 4 e 5 são funções puras em `packages/domain`. Por isso o replay das capturas dá sempre o mesmo catálogo, e o banco pode ser conferido contra ele.

## O que fica no banco

| Tabela | Conteúdo |
|---|---|
| `capture` | Uma linha por busca, com o hash e o arquivo gravado |
| `observation` | O estado atual de cada evento de cada fonte, com posição geográfica indexada |
| `observation_revision` | Toda revisão, com os campos que mudaram e a captura de onde veio |
| `moment` | O estado atual de cada momento: tipo, estágio, nota, se entra no destaque, os dados completos e o texto gravado com as versões |
| `moment_revision` | Cada versão de cada momento |
| `archive_moment` | Os momentos do Arquivo, com os tremores de cada um, o texto e o código do país para a busca (`country_code`, D62) |
| `archive_build` | Quando o Arquivo foi montado, com que versão e até que data. Serve de versão para o cache de `/archive/points` |

Um mesmo terremoto aparece duas vezes em `observation`, uma por fonte. A fusão acontece na detecção, sem alterar as observações.

## A detecção

Roda a cada 5 minutos enquanto o `collect` está no ar, ou na hora com `pnpm engine detect`.

1. **Momentos guardados.** Lê os momentos dos últimos 67 dias e separa os congelados (encerrados, sem tremor novo há mais de 3 dias).
2. **Tremores.** Lê os últimos 37 dias e também todos os tremores dos momentos ainda ativos. Tira os tremores dos congelados.
3. **Fusão.** Registros do mesmo tremor viram um evento: USGS e EMSC a até 60 s, 100 km e 0,5 de magnitude, ou a até 10 s e 40 km com até 1 de magnitude. Duplicatas do próprio USGS entre redes, pela lista `ids` ou pela mesma janela estreita.
4. **Agrupamento.** Do maior tremor para o menor, cada tremor sem dono vira principal e fica com os tremores sem dono da sua janela de Gardner e Knopoff (1974): depois, até o tempo e a distância da janela, que a partir de M7,5 cresce até o comprimento da ruptura (Wells e Coppersmith, 1994); antes, até 14 dias e só na distância clássica. Um tremor que entrou num grupo não abre janela própria, então os grupos não se encadeiam. Antes de classificar o grupo, o motor procura um tremor maior, fora da vista da detecção, em cuja janela o principal caia: um principal do catálogo histórico anterior aos 37 dias, ou o principal de um momento congelado. Se houver, o grupo é réplica dele. Não vira sequência, enxame nem "raro", só um notável pela relevância própria, e o texto diz de qual terremoto é réplica.
5. **Sequência.** O grupo é uma sequência quando o maior tem magnitude 5 ou mais, pelo menos 5 réplicas de magnitude 4 ou mais e fica 0,5 ou mais acima da média dos três seguintes. Um grupo que não é sequência pode virar notável pelo tremor principal, e o momento leva o grupo inteiro. Nenhuma réplica vira momento à parte.
6. **Enxame, fora da publicação.** O grupo seria um enxame quando nenhum domina e existe uma janela de 1, 3 ou 7 dias com 5 ou mais tremores parecidos, improvável para o lugar. Enquanto o método é revisto, o enxame não é gravado: aparece só numa seção à parte da lista de revisão, e o maior tremor do grupo ainda pode virar notável sozinho.
7. **Notável.** Um tremor fora de grupo, ou o principal de um grupo que não é sequência, vira momento por quatro motivos, que podem se somar: forte (magnitude 6 ou mais); significativo para o USGS (significância acima de 600, ou alerta PAGER amarelo ou mais); perto de cidade grande (magnitude 4,5 ou mais e uma cidade de 500 mil habitantes a até 50, 100 ou 200 km do foco, conforme a magnitude); ou raro ali (o limite de 90% do período de retorno passa de 5 anos, contando só tremores principais a até 300 km, nos anos em que o catálogo é completo, e há alguma cidade a até aquela distância). A população entra só nesta conta e não aparece no texto.
8. **Nota e destaque.** Intensidade × raridade × proximidade × confiança, de 0 a 1. Por dia entram no máximo 4 notáveis e 2 sequências, os de maior nota, acima de 0,05. Forte e significativo entram mesmo com nota menor.
9. **Ciclo de vida.** A reconciliação mantém o identificador de cada momento, dá identificador novo quando haveria repetição, retira com referência os momentos absorvidos por outro, e congela os parados há 3 dias. Um congelado ainda acompanha a revisão do tremor principal.
10. **Texto.** O texto de cada momento ativo é gerado de novo e comparado com o gravado. Só o que mudou vai para o banco.

De onde vêm os números de contexto:

| Dado | Arquivo | Origem |
|---|---|---|
| Raridade e histórico do lugar | `fixtures/usgs/history.json.gz` | 297.022 tremores do catálogo do USGS: 6,5 ou mais de 1900 a 1972, e 4,5 ou mais de 1973 até a última atualização mensal, com a profundidade do foco. As réplicas saem na carga, pelo mesmo agrupamento dos momentos. Refeito por `node scripts/context-data.ts history` |
| Cidades e população | `fixtures/geonames/cities15000.json` | 31.803 cidades com 15 mil habitantes ou mais, do GeoNames (CC BY 4.0), sem bairros, distritos nem lugares abandonados, e sem a entrada 11250625, uma cópia de Arifwala posta no Baluchistão (D45). Refeito por `node scripts/context-data.ts cities` |

## O texto de cada momento

O motor monta o texto quando grava o momento, e guarda junto as versões dos métodos, o resumo dos arquivos de contexto e a versão do Node. A API só lê o texto gravado.

O texto sai de `describeMoment`, em `packages/domain`. Primeiro são calculados os fatos, cada um com a sua base. Depois os modelos de frase usam só esses fatos. Um teste confere que todo número do texto existe nos fatos.

| O que o texto diz | Base | De onde vem |
|---|---|---|
| Magnitude, profundidade, réplicas de magnitude 4 ou mais (4,5 ou 6,5 no Arquivo, conforme a época), pessoas que disseram ter sentido, indicador de tsunami | Observado | USGS e EMSC |
| Título, abertura e linha de cima: o fato principal, a característica mais interessante que o título não diz e o país, sem repetir uma peça na outra. Nomes consagrados só quando o USGS dá nome ao evento | Calculado | Fatos do próprio texto. Regra em [como-funciona.md](como-funciona.md), 4.10 |
| Onde fica: no título, a cidade de referência, a de maior população dividida pelo quadrado da distância, a até 50, 100 ou 200 km e depois até 300 km; no mar longe de cidades, a região que a fonte manda, traduzida, ou o mar; na frase, a cidade mais próxima no mesmo país | Calculado | GeoNames, países e mares do Natural Earth, região Flinn-Engdahl das fontes |
| Data com o ano e hora local, ou UTC no mar longe de cidades | Calculado | Fuso da cidade de referência |
| Quantos tremores de magnitude igual ou maior houve num raio de 300 km, sem contar réplicas, e o último, ou que não houve nenhum, só nos anos em que o catálogo é completo. É a mesma busca da raridade | Calculado | Catálogo do USGS: magnitude 6,5 ou mais de 1900 a 1972, e 4,5 ou mais de 1973 a 28/11/2026 |
| Fronteira de placas mais próxima e o tipo dela, só para tremores a menos de 70 km de profundidade, com a subducção preferida nos empates; ou "no interior da placa", longe de fronteiras, num lugar quieto e sem tremor de 7 ou mais desde 1900 | Calculado | Modelo PB2002 (Bird, 2003) e catálogo histórico do USGS |

Os dados ficam em `fixtures/geonames`, `fixtures/naturalearth`, `fixtures/pb2002` e `fixtures/usgs/history.json.gz`, e são refeitos por `node scripts/context-data.ts`.

As páginas do site em `/momentos` e `/fichas` leem o motor em `ENGINE_URL` (padrão `http://127.0.0.1:4310`). Sem o motor no ar, a página avisa.

## O que a tela principal lê

A tela principal (`/`) fala com o motor por uma rota do site, `/api/motor`, que só repassa estas leituras:

| Leitura | O que traz |
|---|---|
| `GET /live` | Responde 200 quando o processo e o banco respondem, e 503 quando o banco não responde. Não pede a chave. Serve ao healthcheck do deploy (D63) |
| `GET /health` | A saúde da coleta: para cada endereço, a última busca bem-sucedida e se está atrasada (mais de três intervalos, no mínimo 15 minutos). Responde 200 com tudo em dia e 503 com algum atraso, para um monitor externo (D50). Inclui a data final do catálogo histórico, atrasado depois de 45 dias (D56). Não pede a chave, para o monitor externo (D63) |
| `GET /now?month=M&day=D` | Tremores de magnitude 2,5 ou mais das últimas 27 horas, já juntando as fontes; os momentos atuais (tremor principal nas últimas 24 horas, ou sequência com tremor nas últimas 48 horas); o resumo das últimas 24 horas exatas (`day`: quantos, quantos de 4,5 ou mais e onde foi o maior); a hora da última busca bem-sucedida no USGS ou no EMSC (`collectedAt`); e o maior momento do Arquivo no dia do calendário de quem pede. Guardado por 30 s |
| `GET /moments/:id` | O momento com o texto. Ids que começam com `a-` são do Arquivo. Um momento retirado responde com o momento que ficou com os tremores dele, e o campo `replaced` |
| `GET /moments/:id/replay` | O pacote da reconstituição, no formato 1: o roteiro, as legendas, os tremores observados e a chegada estimada da onda P a cada estação. A versão sai do conteúdo e vai no `ETag`, com resposta 304 quando não mudou. O cache é de um dia no Arquivo, uma hora num momento encerrado e um minuto num momento em andamento (D57) |
| `GET /archive/points` | Todos os momentos do Arquivo acima de uma magnitude, só com posição, data, tipo e nota. Pode ficar em cache por uma hora, com `etag` pela versão do Arquivo |
| `GET /archive/list` | Até 12 momentos do Arquivo com título: os maiores, os de um ano, os de um dia do ano ou os de um lugar (300 km). Com `mode=region&place=`, os de um lugar da busca, com `year` opcional |
| `GET /places?q=` | A busca geográfica: até 8 países, mares e cidades, com o número de momentos de cada um no Arquivo. Guardado por 5 minutos |
| `GET /places/:id` | Um lugar da busca: o enquadramento, os ids dos momentos dele no Arquivo, até 3 momentos recentes do ao vivo e, para países, o contorno (D62) |

Parâmetros que deveriam ser inteiros são truncados (`limit=12.5` vira 12). Parâmetros que não são números, e ids malformados, recebem 400.

O Arquivo vem da tabela `archive_moment`, preenchida por `pnpm engine archive`. São 10.746 momentos, de 1900 até 31/10/2026, quando começa o ao vivo. Todos estão encerrados. Quando dois momentos caem no mesmo minuto, todos os desse minuto ganham a posição no identificador, como `a-201103110546-38n142e`.

## A base de cada coisa

As observações são **observadas** (D16): vieram de uma fonte, com o instante em que a fonte atualizou, o instante em que buscamos e o estado da revisão. O EMSC não informa estado de revisão no serviço em tempo real, então tudo dele entra como preliminar.

Num momento, a magnitude, o lugar e as contagens são observados. A frequência histórica, a nota e o estágio são **calculados**, com o método descrito acima.

## Limites conhecidos

- **Revisões antigas.** O ao vivo só acompanha revisões de tremores dos últimos 60 dias, e uma parada de mais de 7 dias perde as revisões do meio.
- **Catálogo mensal.** O coletor confere a idade do catálogo a cada hora. Quando ela passa de 31 dias, ele baixa de novo os anos recentes, refaz o catálogo e remonta o Arquivo. Se falhar, tenta de novo depois de 24 horas. Em produção, o arquivo atualizado fica na VPS. No repositório, ele é atualizado a cada publicação (D56).
- **Réplicas de tremores antigos.** A detecção procura o terremoto anterior no catálogo histórico e nos momentos carregados (67 dias). Com a atualização mensal do catálogo (D56), a vista de 37 dias não passa do fim dele. Se a atualização falhar por mais de 45 dias, o `status` e o `/health` avisam.
- **Janela sem parâmetros por região.** Um tremor independente que cai na janela de outro maior vira réplica dele, e um tremor disparado longe, como Nias em 2005, também. Detalhes em [como-funciona.md](como-funciona.md), 4.5.
- **Nomes de cidade como no GeoNames.** Os países saem em português do Brasil. Só cerca de 50 cidades grandes têm o nome brasileiro, numa lista conferida à mão.
- **Regiões só no ao vivo.** O catálogo histórico não tem nome de lugar, então tremores do Arquivo longe de cidades ficam com o nome do oceano. Regiões novas, fora da tabela de tradução, também. Detalhes em [como-funciona.md](como-funciona.md), 4.8.
- **Sem agendador.** O ritmo é um temporizador dentro do processo. O `pg-boss`, previsto no plano, entra quando houver tarefa de verdade.
- **Relatos quase só dos Estados Unidos.** A significância do USGS depende dos relatos abaixo de M6,3, e o formulário é pouco usado fora dos Estados Unidos. A cidade grande compensa em parte. Detalhes em [como-funciona.md](como-funciona.md), 4.7.
- **Tipo de fronteira do modelo.** O tipo vem do movimento relativo das placas no PB2002 e pode não bater com a falha que rompeu, como na Turquia em 2023. Detalhes em [como-funciona.md](como-funciona.md), 4.9.
- **Fontes.** USGS: domínio público. EMSC: CC BY 4.0, exige crédito. Conferido em 30/11/2026.
