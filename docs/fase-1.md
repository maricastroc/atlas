# Fase 1: o momento

Plano proposto em 29/11/2026, antes de qualquer código. Nada daqui começa sem o seu ok.

## A ideia em uma frase

Ao fim da fase 1, o Atlas encontra sozinho acontecimentos sísmicos que valem atenção, conta cada um em linguagem de gente, deixa explorar a história deles no tempo e reconstitui cada um numa cena que dá para rever e compartilhar. O globo vira palco. O produto é o momento.

## Por que terremotos, e por que só eles agora

Terremoto é a categoria com o melhor dado aberto (USGS e EMSC, catálogo desde o século XIX), acontece todo dia e tem o replay mais forte: a onda que atravessa o planeta em minutos. E, principalmente, o catálogo histórico deixa testar a detecção em décadas de dados reais antes de ligar o motor ao vivo. Fazer uma categoria inteira, do dado bruto até o replay compartilhado, prova o modelo do momento. As outras categorias entram na fase 2 encaixando no mesmo modelo.

## O que torna o Atlas original nesta fase

1. **A primeira tela é "o que aconteceu", não "o que existe".** No estado Agora aparecem de 3 a 8 momentos das últimas 24 horas, numa lista calma, e eles pulsam no globo. Nenhuma lista de camadas.
2. **Detecção que vai além do que o catálogo declara.** O USGS publica centenas de tremores por dia. O Atlas escolhe, agrupa e nomeia três tipos de momento:
   - **Terremoto notável:** forte, raro para o lugar, ou perto de muita gente.
   - **Sequência:** o tremor principal e as réplicas, um momento que cresce durante dias.
   - **Enxame:** muitos tremores pequenos sem um principal. Quase nunca vira manchete e é dos fenômenos mais curiosos (Reykjanes em 2023, Santorini em 2025).
3. **Raridade local, com olhar brasileiro.** Um magnitude 4 no Japão não é notícia; no Brasil é um acontecimento. A pontuação compara cada tremor com a história do próprio lugar, tirada do catálogo.
4. **Contexto que responde às perguntas de quem não é especialista:**
   - onde, em palavras;
   - a que horas no lugar, e se era dia ou noite lá;
   - quanta gente mora perto;
   - se é raro ali;
   - por que ali, pela fronteira de placas;
   - quem sentiu, pelos relatos enviados ao USGS;
   - o tamanho em escala humana.
5. **O tempo como forma de explorar.** O eixo abre de horas para décadas. Cada momento mostra a história sísmica do lugar ("os maiores num raio de 300 km desde 1900"), e qualquer data pode ser aberta ("o que aconteceu neste dia").
6. **Reconstituição que ensina.** No replay, as ondas P e S se espalham pelo planeta na velocidade real e as estações sismográficas acendem quando a onda chega. As réplicas surgem e o céu do instante aparece, com o dia e a noite. Quando houver, entra o sismograma de verdade de uma estação, medido.
7. **Honestidade visível.** Tudo o que aparece declara a própria base, e são só três (D16 em [decisoes.md](decisoes.md)):
   - **observado:** medido por instrumentos e publicado por uma fonte;
   - **calculado:** derivado por um método determinístico, com precisão conhecida;
   - **reconstrução aproximada:** imagem gerada por um modelo simplificado de algo que ninguém mediu ponto a ponto, como a frente de onda.

   Cada base tem um traço próprio na tela e verbos próprios no texto. Cada momento também diz por que foi detectado, de quais fontes veio e o que foi revisado.

## Escopo

**Entra:**
- Terremotos do USGS (feed de minuto em minuto e catálogo) e do EMSC (tempo real por WebSocket e catálogo). Os dois foram conferidos hoje e respondem.
- Os três tipos de momento, com ciclo de vida: candidato, confirmado, em andamento, encerrado e revisado.
- Arquivo histórico construído pelo mesmo motor sobre o catálogo do USGS.
- Os estados Agora, Momento e Arquivo no globo.
- Página de cada momento, com texto completo, imagem para compartilhar e o globo ao tocar.
- Seis fichas escritas por mim e revisadas por você: Terremoto, Magnitude, Profundidade, Ondas sísmicas, Réplicas e Enxame sísmico.

**Fica para depois:**
- Outras categorias e o Em breve (fase 2).
- Tempo real por WebSocket: para terremotos, consultar a cada minuto basta.
- Contas, avisos e mesa de edição completa. Nesta fase, curadoria só por linha de comando.
- TimescaleDB: não há fluxo volátil para guardar em buffer nesta fase.
- Vídeo.
- Estimativas de mortos ou de danos. O Atlas não faz isso.

## Arquitetura

```
packages/core      já existe: sol, tempo, órbita, geometria
packages/domain    novo: momento, sinal, observação, proveniência, revisão
                   regras de detecção puras e determinísticas, sem rede nem banco
                   modelos de texto com fatos
apps/engine        novo: motor Node, um processo
                   coletores, pipeline, tarefas, API de leitura
apps/web           o site atual, ganhando páginas de momento e arquivo
```

O caminho de um dado, como na proposta:
1. coleta;
2. normalização;
3. fusão entre USGS e EMSC;
4. sinais;
5. correlação (sequências e enxames);
6. pontuação;
7. ciclo de vida;
8. contexto e texto;
9. publicação (pacote de replay e imagem).

Do passo 2 ao 8, tudo é função pura em `packages/domain`. Isso permite repetir um dia gravado e obter sempre os mesmos momentos.

### Dependências novas, com justificativa

| O quê | Para quê | Por que esta |
|---|---|---|
| Postgres 17 com PostGIS, em Docker no desenvolvimento | Momentos, catálogo, cidades, consultas por distância | Já decidido na proposta. O Docker Desktop já está instalado |
| `pg` | Falar com o Postgres | O pg-boss já usa o `pg` por dentro, então fica um driver só |
| `pg-boss` | Tarefas: preencher o arquivo, gerar replays e imagens | Já decidido na proposta |
| Migrações em SQL puro, com um executor nosso de poucas linhas | Esquema do banco | Evita uma biblioteca de migração |
| `next/og`, já incluso no Next | Imagem de compartilhamento | Sem dependência nova |

**O que eu não adicionaria agora:** o `uWebSockets.js`. Ele é distribuído pelo GitHub, não pelo npm, e só faz diferença com tempo real pesado (aviões, na fase 2). Para a API de leitura desta fase, o `node:http` basta.

### Dados de contexto (licenças a conferir no dia de usar)

| Dado | Fonte | Licença |
|---|---|---|
| Cidades, população e nomes em português | GeoNames (`cities1000` e nomes alternativos) | CC BY 4.0, conferido hoje |
| Países e mares | Natural Earth v5.1.2 | Domínio público. Os nomes de cidade em português do Natural Earth não foram usados: seguem a grafia de Portugal |
| Fronteiras de placas tectônicas | PB2002 (Peter Bird), conversão de Hugo Ahlenius e Nordpil | ODC-BY 1.0, conferido em 30/11. Exige crédito |
| Tempo de percurso das ondas P e S | Tabelas de Kennett para o ak135 (1995) | Decidido na etapa 5 (D54). O serviço do EarthScope foi aposentado e o FTP da ANU não responde mais. As tabelas vêm da cópia em texto do ObsPy, fixada por commit, e foram validadas contra o TauP e contra chegadas medidas pelo USGS |
| Estações sismográficas e sismogramas | Serviços FDSN do EarthScope | Uso aberto com citação, até 24 h de uma estação por pedido. Não pode ser usado como fluxo contínuo |

## Detecção, com base científica

- **Fusão USGS e EMSC.** É o mesmo evento quando estão a menos de 60 s, 100 km e 0,5 de magnitude um do outro. O EMSC costuma chegar primeiro na Europa e no Mediterrâneo. O momento nasce como candidato e é confirmado quando o USGS revisa ou quando as duas fontes concordam.
- **Sequências.** As réplicas são associadas ao tremor principal pelas janelas de espaço e tempo de Gardner e Knopoff (1974), que crescem com a magnitude. É o método clássico de separar sequências num catálogo.
- **Enxames.** A taxa de tremores numa célula é comparada com a taxa de fundo do próprio lugar, calculada do catálogo. O alarme dispara quando a contagem é improvável demais para um processo de Poisson. A diferença para uma sequência vem da lei de Båth: numa sequência, a maior réplica costuma ser cerca de 1,2 menor que o principal; num enxame, nenhum tremor domina.
- **Pontuação.** Segue a fórmula da proposta: intensidade, raridade local, gente exposta e confiança, cada fator explicável. Cada momento guarda os números que o fizeram ser escolhido, e a página mostra isso em "por que foi detectado".
- **Calibração.** O arquivo histórico diz quantos momentos o motor criaria por dia. O alvo é de 3 a 8 por dia no mundo, com teto por tipo. Antes de ligar ao vivo, você revisa uma lista dos últimos 30 dias.
- **Casos de referência em teste.** O motor precisa reconhecer certo cada um destes:
  - a sequência da Turquia em 6/2/2023, com dois tremores principais;
  - Noto, no Japão, em 1/1/2024;
  - o enxame de Reykjanes, na Islândia, em novembro de 2023;
  - o enxame entre Santorini e Amorgos, no começo de 2025;
  - Kamchatka, em 29/7/2025;
  - um tremor pequeno no Brasil que só vira momento pela raridade.

## Contexto e texto

- **Textos de modelo, sem IA generativa.** Os modelos são preenchidos só com fatos do momento. Um teste garante que todo número de todo texto existe nos fatos.
- **Tom.** Calmo, factual, sem nome de pessoas, sem especulação, sem estimar vítimas.
- **O que cada momento diz:**
  - lugar em palavras ("a 80 km de Kagoshima, Japão");
  - hora local e se era dia ou noite no lugar, usando o módulo do Sol da fase 0;
  - população das cidades num raio;
  - posição na história do lugar;
  - profundidade explicada;
  - escala de energia ("32 vezes mais que um de magnitude 6");
  - relatos de quem sentiu, quando houver;
  - a placa e o tipo de fronteira;
  - o sinal de tsunami do USGS, explicado como ele é: um aviso de que o evento foi grande e no mar, não de que houve tsunami.

## Exploração temporal

- **O eixo do tempo ganha zoom:** 24 horas, 7 dias, 30 dias, 1 ano, 10 anos e 100 anos. Os momentos aparecem marcados, e a faixa de atividade vira o sismograma do planeta que a proposta desenhou.
- **"Neste lugar":** ao abrir um momento, a história sísmica da região aparece no eixo.
- **"Neste dia":** escolher uma data mostra os momentos daquele dia em qualquer ano.
- **Tamanho do arquivo:** proponho tudo de magnitude 5 ou mais desde 2000 e tudo de 6,5 ou mais desde 1900, consultado em páginas, como o USGS recomenda. A conta exata de volume sai na primeira etapa.

## Reconstituição

O replay de um momento sísmico é um pacote estático, imutável, com versão no formato, servido como arquivo. Ele traz:
- **Capítulos:** antes, ruptura, a onda pelo planeta, réplicas, depois.
- **Câmera dirigida e interrompível.**
- **Ondas P e S como círculos** que crescem sobre o globo pelas tabelas de tempo de percurso. Mostradas como calculadas.
- **Estações da rede sismográfica global** acendendo no instante em que a onda chega. Também calculado.
- **Réplicas surgindo no tempo certo**, e o dia e a noite do instante.
- **Sismograma real de uma a três estações**, mostrado como medido, sincronizado com o relógio do replay. É a etapa opcional.
- **Link da cena exata:** momento, instante e câmera.
- **Página do momento leve no celular:** texto e imagem primeiro, globo só quando a pessoa toca.

## Ordem de trabalho

Cada etapa termina em algo que você vê.

A identidade foi consolidada em 30/11 (D17 a D19). As etapas 4 e 5 seguem [identidade/sistema.md](identidade/sistema.md) e o protótipo em `/estudo`, que já resolve a câmera, o eixo e a forma do replay com dados fixos.

| Etapa | O que sai | Como você confere |
|---|---|---|
| 0. Fechamento técnico | Feito em 30/11: commits da fase 0, remoção do Cesium e a correção do Safari (era a interface, não o WebGL; de 24 para 58 qps) | Falta só o seu iPhone, pelo link |
| 1. Modelo e motor | Feito em 30/11: `packages/domain`, `apps/engine`, Postgres local, coletores do USGS e do EMSC gravando a entrada em disco. Como rodar em [motor.md](motor.md) | `pnpm engine collect` coleta e grava; `pnpm engine verify` mostra que o banco é exatamente o que as capturas gravadas produzem |
| 2. Detecção | Feito em 30/11, à espera da sua revisão: notável, sequência, enxame, fusão e ciclo de vida, rodando sobre o catálogo. Regras em [motor.md](motor.md) | A lista em [revisao/momentos-30-dias.md](revisao/momentos-30-dias.md), e os seis casos de referência passando nos testes |
| 3. Contexto e texto | Feito em 30/11: lugar, hora e luz local, população, história, placas, escala, relatos e as seis fichas, em `content/fichas` | A página de cada momento em texto, sem globo ainda, em `/momentos`. Fichas em `/fichas` |
| 4. O globo a serviço do momento | Feito em 30/11: a tela principal lê o motor. Agora com os momentos das últimas 24 horas e o "neste dia"; Momento com voo, eixo fechado, reconstituição e Prancha com o texto real; Arquivo com eixo de décadas, filtros de magnitude e tipo, "neste lugar" e "neste dia" | Navegar pelos momentos reais e pelo arquivo em `/`. A tela antiga segue em `/?shot=...` e `/?bench=...`, para as medições |
| 5. Reconstituição | Feito em 02/12, em sete passos (D52 a D60, plano em [etapa-5.md](etapa-5.md)): ondas pelo ak135 com a profundidade, a reconstituição em cinco capítulos com controles, o catálogo com a profundidade e a atualização mensal, o pacote com versão, o link da cena, a imagem de compartilhamento e o cartão do momento no HTML | Abrir um momento pelo link no celular e rever a cena |
| Busca geográfica | Feita em 02/12, antes da segunda categoria (D62): países, mares e cidades pelo nome, com o Arquivo filtrado pelo lugar, o contorno do país e a costa de 300 km | Buscar "Japão" no cabeçalho de `/` |
| 6. Opcional | Sismograma real, e o motor rodando 24 horas por dia na Railway (D63) por duas semanas para validar a detecção ao vivo | Momentos aparecendo sozinhos, com atraso medido |

## Riscos

| Risco | Mitigação |
|---|---|
| Desempenho no iPhone | No Safari do Mac ficou em 58 qps depois da correção (D15). Falta medir num iPhone real. Toda mudança de interface passa pela sonda de 10 s no Safari |
| Detecção ruidosa ou chata | Calibrar no arquivo histórico e revisar com você antes de ligar ao vivo. Teto diário por tipo |
| Licenças de placas e de tabelas de ondas | Conferir antes de usar. Sem licença clara, a placa sai do texto e a onda usa um modelo de velocidade simples, marcado como aproximação |
| Textos rasos | As seis fichas revisadas por você, e cada número rastreável |
| Revisões de magnitude nas primeiras horas | O momento guarda o histórico de revisões e mostra "revisado" |
| Tom diante de tragédias | Sem números de vítimas, sem ranking, sem especulação; só fatos com fonte |

## Decisões que preciso de você

1. **Motor no ar ainda nesta fase**, hoje na Railway em vez de uma VPS (D63), para validar a detecção ao vivo por duas semanas (cerca de US$ 5 por mês na Railway, D63)? Recomendo que sim, na etapa 6.
2. **Só português nesta fase**, com os modelos de texto prontos para o inglês depois? Recomendo que sim.
3. **Profundidade do arquivo:** magnitude 5 ou mais desde 2000 e 6,5 ou mais desde 1900? Recomendo que sim.
4. **Sismograma real** dentro da fase 1 (etapa 6) ou na fase 2?
5. **Fase 0:** commit do estado atual, com o Cesium, para a comparação ficar no histórico, e depois a remoção num segundo commit?
