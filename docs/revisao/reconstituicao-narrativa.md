# A reconstituição para quem nunca estudou sismologia

02/12/2026. Ramo `replay-narration`. **Aprovada por Mariana no mesmo dia, com a duração de 74 a 110 s (D66).**

As capturas são do Chrome sem janela, com o banco local clonado e os textos regenerados com o método novo:
- `antes/`: o código anterior, com a cena parada em instantes fixos;
- `depois/`: uma captura por legenda, com a cena parada no meio dela;
- `comparar/`: os pares lado a lado.

Desktop de 1440 × 810 e celular de 390 × 844.

## Resumo

- **As explicações cabem no tempo de leitura.** Cada legenda fica na tela de 4,5 a 10 s, conforme o tamanho. A reconstituição passa de 19–27 s para 74–110 s.
- **Cada elemento entra quando é explicado.** Os anéis, os rótulos das ondas, as estações e as linhas de contagem aparecem junto com a legenda que diz o que são. Nenhuma legenda fala de algo que ainda não está no globo.
- **Observado, calculado e simulado ficam separados no texto e na marca.** As chegadas às estações são estimativas, ditas com "estima-se" ou "pelo cálculo". As réplicas são "prováveis", com a marca de dado calculado.
- **Os dois comportamentos da gravação eram defeitos.** Os dois foram corrigidos e conferidos com uma sonda (seção 1).
- **Os textos cobrem os outros casos:** foco profundo, sem profundidade, ruptura de 8 ou mais, terremoto antigo, estações que ainda não existiam, sequência em andamento, provável réplica de outro terremoto e enxame.

## 1. Os dois comportamentos da gravação

### "Fim da reconstituição" com o relógio antes do terremoto

- **Hipótese:** estado velho. O cartão guardava o último estado da reconstituição anterior, e uma nova só o atualizava no primeiro quadro, depois do voo de 1,6 s até o começo.
- **Medição:** terminar uma reconstituição, abrir a Prancha, voltar e reconstituir de novo. Por 1,6 s, o cartão mostrou "Fim da reconstituição", com o botão "Rever", enquanto o relógio corria para trás, de "T − 00:00:00" a "T − 00:00:44". Com uma reconstituição anterior em andamento, o voo mostrava "Tempo 86 vezes mais rápido". Na primeira de todas, mostrava "Pausado" e "Continuar".
- **Correção:** a reconstituição começa num estado próprio, "Preparando a reconstituição". O relógio fica parado no começo, e os controles ficam desligados até o primeiro quadro. Saltar de capítulo durante o voo se perdia, e por isso os controles ficam desligados.
- **Conferido:** o mesmo roteiro, depois da correção, mostrou "Preparando a reconstituição" e "00:00:45 · antes do terremoto" até o primeiro quadro.

### O relógio do cartão e o do eixo diferentes

- **Hipótese:** cadências diferentes, e não arredondamento. O relógio grande era escrito a cada quadro. A bandeira do eixo e o relógio UTC do canto, a cada 200 ms.
- **Medição:** amostras a cada 70 ms. A 15 vezes, o eixo ficava de 1 a 3 s atrás do cartão. A 68 vezes, a diferença chegava a 14 s.
- **Correção:** o cartão, a bandeira do eixo e o relógio do canto saem do mesmo instante, na mesma atualização.
- **Conferido:** nenhuma diferença em todas as amostras, nesta ordem: tocar, pausar, continuar, avançar e voltar capítulo, arrastar o eixo em três pontos, barra de espaço, abrir o link copiado, ir ao fim e reproduzir de novo.

### Achado de passagem

**Arrastar a linha do tempo soltava a câmera.** Ela parava de seguir a onda, e o link copiado passava a levar `camera=`. A D55 diz que só arrastar o globo solta a câmera. Corrigido.

## 2. Os textos da reconstituição

Os textos saem dos fatos do momento, com os números do motor. Os exemplos são de Tōhoku (2011), da Bolívia (1994, 631 km), de Anchorage (4,8, 02/12/2026), do Mar de Bering (em andamento), do enxame de Manyoni e de Kamchatka (1923).

### Antes

| Antes | Depois |
|---|---|
| "O último tremor de magnitude 4,8 ou mais num raio de 300 km tinha sido em agosto de 2026." | "Sem contar réplicas, o último terremoto dessa magnitude ou maior a até 300 km daqui foi em agosto de 2026." |
| "Um minuto antes da ruptura." (eram 45 s) | "Sem contar réplicas, nenhum terremoto dessa magnitude ou maior tinha sido registrado a até 300 km daqui desde 1900." (Bolívia) |
| (nada) | "Em 27 de novembro de 2025, um terremoto de magnitude 6,0 atingiu esta região, a 38 km daqui." (Anchorage, provável réplica) |
| "2 dias antes, um tremor de magnitude 7,3 sacudiu a mesma região." | "2 dias antes, um tremor de magnitude 7,3 atingiu a mesma região." (Tōhoku) |
| (nada) | "A reconstituição começa 45 segundos antes do terremoto." (sem contexto) |

- **"Sem contar réplicas" ficou.** A busca no catálogo deixa as réplicas de fora. Sem a ressalva, a frase sugerida ficaria falsa quando uma réplica de um terremoto mais antigo fosse maior e mais recente. É o caso comum perto de Anchorage.
- **"Dessa magnitude"** só vale quando a busca usa a magnitude do próprio terremoto. Abaixo de 4,5, a busca compara com 4,5, e o texto diz "de magnitude 4,5 ou maior".
- **A ordem:** primeiro o terremoto maior de que este é provável réplica, depois um tremor anterior, depois o histórico.

### O terremoto

| Antes | Depois |
|---|---|
| "A falha se rompe a 38 km de profundidade, com magnitude 4,8." | "A 38 km de profundidade, uma ruptura nas rochas libera energia e provoca um terremoto de magnitude 4,8." |
| "… A onda P leva 73 s para chegar à superfície." (antes de a onda P ser apresentada) | "Dessa profundidade, as primeiras ondas levam cerca de 73 segundos para chegar à superfície." (foco a 70 km ou mais) |
| "A falha se rompe, com magnitude 9,1. O catálogo não registra a profundidade, então as ondas são calculadas como se o tremor fosse raso." | "Uma ruptura nas rochas libera energia e provoca um terremoto de magnitude 9,5." e "O catálogo não informa a profundidade. As ondas são calculadas como se ele tivesse ocorrido perto da superfície." |
| (nada) | "Num terremoto deste tamanho, a ruptura avança por mais de cem quilômetros. As ondas são calculadas a partir de onde ela começou." (8 ou mais, raso) |

- **A ruptura de 8 ou mais** só ganha a ressalva quando é rasa. A do foco profundo da Bolívia foi compacta, e a frase seria falsa ali.

### As ondas

Antes, eram duas legendas. Agora são seis, cada uma no seu momento:

| Antes | Depois |
|---|---|
| "A onda P, a mais rápida, abre caminho. A onda S vem atrás, mais lenta e mais forte." | 1. "A energia liberada se espalha pelo interior da Terra em ondas sísmicas. Os círculos mostram até onde elas devem ter chegado." |
| | 2. "As ondas P, de primárias, chegam primeiro. Elas comprimem e expandem as rochas na direção em que avançam." |
| | 3. "As ondas S, de secundárias, vêm depois. Elas sacodem as rochas perpendicularmente à direção em que avançam." |
| (só a linha de baixo) | 4. "Os pontos são estações de monitoramento sísmico. Cada um se acende quando, pelo cálculo do Atlas, as ondas devem chegar lá." |
| "Mais longe do epicentro, só os sismógrafos registram a passagem das ondas." | 5. "Ao se afastarem, as vibrações geralmente enfraquecem. Mesmo quando ninguém sente, instrumentos sensíveis podem detectá-las." |
| (no fim) "Em 14 minutos, a onda P percorreu mais da metade do caminho até o outro lado do planeta." | 6. "Em cerca de 14 minutos, as primeiras ondas chegam a lugares a 10.900 km daqui, mais de um quarto da volta ao planeta." |

- **"Mais forte" saiu.** A onda S costuma sacudir mais que a P, mas não sempre, e a ficha já diz que as ondas de superfície são as que mais sacodem prédios.
- **A distância concreta:** 98° de arco, o fim da tabela do ak135, dão 10.900 km pela superfície.
- **Num terremoto antigo,** a legenda 4 muda:
  - "Os pontos são estações de monitoramento sísmico de hoje. Em 1994, só 54 delas já funcionavam. Cada um se acende quando as ondas chegariam lá." (Bolívia)
  - "… de hoje, que ainda não existiam em 1923 …" (Kamchatka)
  - A conta vem da data de início de cada estação, que o arquivo da EarthScope já trazia.

### Réplicas, ou O enxame

| Antes | Depois |
|---|---|
| "Depois vêm as réplicas. O relógio acelera, porque elas ficam cada vez mais raras." | 1. "Após o terremoto principal, novos tremores podem ocorrer enquanto as rochas se reajustam. São as réplicas." |
| | 2. "Cada ponto é um tremor registrado. Pela distância, pelo tempo e pela magnitude, o Atlas estima que seja uma réplica." |
| | 3. "O relógio acelera porque as réplicas ficam cada vez mais raras com o tempo." |
| (o enxame era contado como réplicas) | No enxame: "Outros tremores de tamanho parecido seguem na mesma área. Sem um tremor bem maior que os outros, o conjunto é chamado de enxame." e "Cada ponto é um tremor registrado. Pela distância e pelo tempo, o Atlas estima que ele faça parte do enxame." |

### Depois

| Antes | Depois |
|---|---|
| "A maior réplica, de magnitude 7,9, veio 30 minutos depois." | "A maior réplica, de magnitude 7,9, veio 30 minutos depois do terremoto principal." Em andamento: "Até agora, a maior réplica …" |
| "Em 14 minutos, a onda P percorreu …" (sem réplicas) | "São os registros reais dessas ondas, em estações do mundo todo, que permitem localizar o terremoto e medir sua magnitude." |
| (nada) | Provável réplica: "Pela distância e pelo tempo, o Atlas estima que este seja uma réplica daquele terremoto de magnitude 6,0. Réplicas são tremores que seguem um terremoto maior." |
| (nada) | Antes de 1964: "Em 1960, a rede mundial de sismógrafos era bem menor que a de hoje. Por isso, a posição, a profundidade e a magnitude deste terremoto são menos precisas." |
| (nada) | Em andamento: "A sequência ainda está em andamento. A reconstituição vai até o último tremor registrado." |
| (nada) | Enxame: "O enxame reuniu 7 tremores registrados, ao longo de 18 horas." |

### A linha de baixo

Ela só aparece depois da legenda que a explica. O espaço dela fica reservado, para o cartão não pular.

| Antes | Depois |
|---|---|
| "Pela estimativa, a onda P já chegou a 45 das 164 estações sismológicas." (desde o começo, antes do terremoto) | "Estima-se que as primeiras ondas já tenham alcançado 45 das 164 estações de monitoramento sísmico." (simulação aproximada) |
| (igual nos tremores antigos) | "Pelo cálculo, as primeiras ondas teriam alcançado 16 das 164 estações de hoje." |
| "4.574 réplicas de magnitude 4,5 ou mais até 15 de fevereiro de 2014" (observado) | "4.574 prováveis réplicas de magnitude 4,5 ou mais até 15 de fevereiro de 2014" (dado calculado) |
| "Nenhuma réplica de magnitude  ou mais" (enxame, texto quebrado) | "6 tremores do enxame depois deste, até …" |

### As outras telas

A mesma regra vale para o texto gravado na detecção (método 13), que aparece no cartão do momento, na Prancha e em `/momentos`.
- **A abertura de uma provável réplica:** "É uma réplica do terremoto de magnitude 6,0 de 27 de novembro de 2025 …" virou "Provável réplica do terremoto de magnitude 6,0 de 27 de novembro de 2025, cujo epicentro ficou a 38 km."
- **O parágrafo da réplica:** "Pelo método do Atlas, ele é uma réplica daquele terremoto." virou "Pela distância e pelo tempo, o Atlas o considera uma provável réplica daquele terremoto."
- **As contagens:** "Foram registradas 4.574 réplicas …" virou "Foram registradas 4.574 prováveis réplicas …", no parágrafo e no destaque. A contagem passa à base calculada.
- **A ficha de réplicas** ganhou um parágrafo sobre a estimativa.
- **A ficha de ondas** passou a descrever os dois traços e as estações de hoje.
- **O título** "Um grande terremoto e suas réplicas" ficou. Que um terremoto de 7 ou mais teve réplicas não está em dúvida. Só a ligação de cada tremor é estimada.

## 3. Rótulos e controles

| Atual | Sugerido | Adotado | Observação |
|---|---|---|---|
| T − 00:00:27 | 00:00:27 · Antes do terremoto | **00:00:27** e, ao lado, ANTES DO TERREMOTO | No cartão, o número grande e a relação ao lado, em rótulo. No eixo, "00:00:27 · antes do terremoto". No celular, a bandeira do eixo mostra só o número, para caber. Entre 0 e 1 s: "início do terremoto" |
| T + 00:03:47 | 00:03:47 · Após o terremoto | **00:03:47 · após o terremoto** | Para tempos longos: "21 meses · após o terremoto" |
| Tempo 68 vezes mais rápido | Reprodução acelerada · 68× | **Reprodução acelerada · 68×** | Perto de 1 vez: "Tempo real". Com o relógio parado: "Relógio parado" |
| Cada segundo aqui vale 5 dias | (manter a forma intuitiva) | **Cada segundo da reprodução representa 5 dias** | |
| Onda P ≈ 800 km | Onda P · aproximadamente 800 km | **Onda P · cerca de 800 km** | "Cerca de" diz o mesmo e cabe melhor no rótulo sobre o globo, também no celular |
| Onda S ≈ 450 km | Onda S · aproximadamente 450 km | **Onda S · cerca de 450 km** | Idem |
| Observado | Dados observados | **Dados observados** | Vale para todo o Atlas, também na Prancha e nas marcas lidas por leitor de tela |
| Calculado | Dados calculados | **Dados calculados** | Idem |
| Reconstrução aproximada | Simulação aproximada | **Simulação aproximada** | Idem. Também evita confusão com "reconstituição" |
| Reconstituir | Ver reconstituição | **Ver reconstituição** | |
| Ler a Prancha | Explorar o acontecimento | **Explorar o acontecimento** | Combina com "acontecimento sísmico", a unidade da revisão de textos das outras telas |
| Rever | Reproduzir novamente | **Reproduzir novamente** | No celular, "Reproduzir", para os controles caberem numa linha (D58) |

**Como distinguir as ondas.**
- **No globo:** o anel da onda P tem traços longos, e o da S é pontilhado. Antes, os dois tinham traços parecidos.
- **No rótulo:** cada um começa com um pedaço do mesmo traço.
- **Na hora da explicação:** o rótulo da onda fica na cor de destaque enquanto a legenda fala dela.
- **O motivo é narrativo (D19):** ligar a legenda ao anel sem a pessoa ter de deduzir. A cor dos dois anéis continua a mesma, porque os dois são simulação.
- **O rótulo só aparece com a legenda da onda,** e some enquanto cobriria o cartão ou o cabeçalho.

## 4. Os capítulos

Antes, O terremoto, As ondas, Réplicas e Depois. Num enxame, "O enxame" toma o lugar de Réplicas. A navegação livre entre eles continua: Anterior, Próximo, arrastar o eixo e o link.

## 5. Ritmo e legibilidade

**A regra:** cada legenda fica na tela 1 s mais 1 s a cada 16 letras, entre 4,5 e 10 s. É uma leitura calma, com folga para olhar o globo. A constante fica em `REPLAY.reading`, no domínio.

| Acontecimento | Antes | Depois |
|---|---|---|
| Sem réplicas (Anchorage, 4,8) | 19 s | 74 s |
| Com réplicas (Bering, 7,4) | 27 s | 99 s |
| Tōhoku (9,1) | 27 s | 100 s |
| Bolívia (8,2, 631 km) | 27 s | 101 s |
| Valdivia (1960) e Kamchatka (1923) | 27 s | 110 s |

**O ritmo das ondas.** Ele acelera de forma contínua, sem saltos de velocidade, de cerca de 3 para 25 vezes. Num terremoto raso, os marcos caem aos 12 s, 60 s, 134 s, 239 s, 395 s e 590 s depois da ruptura. A ruptura de um grande terremoto passa em tempo real.

**Legibilidade.**
- **A legenda sai do itálico.** Ela é lida por 5 a 10 s sobre uma imagem em movimento, e o itálico da Newsreader cansa em frases longas. Fica a mesma letra, reta, de 19 a 24 px, com o halo da D45. O itálico continua na abertura do cartão do momento, que é lida parada.
- **A linha de baixo** sai da letra de dados, em 13 px, para a de rótulo, em 15 px (14 no celular). Agora ela é uma frase, e não um código.
- **A relação com o terremoto** fica ao lado do relógio, em rótulo de 14 px.
- **O ritmo** passa de 12,5 para 13 px.
- **A legenda das bases e as ações** ("Explorar o acontecimento", "Voltar") só aparecem com a cena parada. Tocando, o cartão mostra só o relógio, o ritmo, a legenda, a linha de baixo e os controles.
- **Altura reservada:** a legenda tem 4 linhas no desktop e 5 no celular, e a linha de baixo tem 2. Assim o cartão não pula a cada legenda.

**No celular.**
- O globo sobe: o enquadramento da reconstituição reserva 48% da altura para o cartão, contra 34% antes. O epicentro e os anéis próximos ficam acima do texto.
- A linha de cima (Arquivo · Sequência · data · país) some na reconstituição. A data continua no relógio do canto.
- Os rótulos das ondas somem quando cobririam o cartão.

## 6. Capturas

### Lado a lado

![Tōhoku, a onda P](capturas-narrativa/comparar/desktop-tohoku-onda-p.jpg)
![Tōhoku, as estações](capturas-narrativa/comparar/desktop-tohoku-estacoes.jpg)
![Tōhoku, réplicas](capturas-narrativa/comparar/desktop-tohoku-replicas.jpg)
![Bolívia, foco profundo](capturas-narrativa/comparar/desktop-bolivia-profundo.jpg)
![Anchorage, antes](capturas-narrativa/comparar/desktop-anchorage-antes.jpg)
![Anchorage, fim](capturas-narrativa/comparar/desktop-anchorage-fim.jpg)
![Celular, Tōhoku, a onda S](capturas-narrativa/comparar/celular-tohoku-onda-s.jpg)
![Celular, Tōhoku, as estações](capturas-narrativa/comparar/celular-tohoku-estacoes.jpg)
![Celular, Bolívia, foco profundo](capturas-narrativa/comparar/celular-bolivia-profundo.jpg)

### Uma por legenda

A pasta `depois/desktop` tem uma captura de cada legenda dos três acontecimentos. A pasta `depois/celular` tem as principais.

As capturas paradas mostram a legenda das bases e as ações. Tocando, elas somem.

## 7. O que foi preservado

- **Determinismo:** o pacote continua igual byte a byte em qualquer ordem dos tremores. As legendas agora têm o ponto do roteiro e o elemento que apresentam (formato 2). O link continua guardando o tempo do tremor, e por isso os links antigos continuam valendo com o roteiro mais longo.
- **Bases:** os eventos continuam observados. As chegadas e as ondas continuam simulação aproximada. A ligação de réplicas e de enxame fica declarada como calculada no pacote.
- **A câmera e a cena** continuam as mesmas, só mais lentas, e a cena continua uma função do tempo da tela.
- **Movimento reduzido:** um quadro fixo por legenda, com o tempo de leitura dela.
- **Outras categorias:** o ritmo por marcos e a regra de leitura não sabem nada de terremotos.

## 8. Verificação

- **Testes:** os 229 passam, com 21 novos:
  - núcleo: ritmo por marcos;
  - domínio: tempo de leitura, ordem das explicações, sincronia com o fenômeno e os casos da seção 2;
  - site: relógio, ritmo e linha de baixo.
- **Tipos e lint:** sem erros.
- **Sincronia:** a sonda da seção 1.
- **Sonda de 10 s:** Chrome sem janela, build de produção, Tōhoku com 4.631 tremores na cena.

| | Agora | As ondas | Réplicas |
|---|---|---|---|
| Desktop, 1440 × 810 | 60 qps, p95 16,7 ms | 60 qps, p95 16,7 ms | 60 qps, p95 16,8 ms |
| Celular, 390 × 844 | 60 qps, p95 16,8 ms | 60 qps, p95 16,7 ms | 60 qps, p95 16,7 ms |

Nenhum quadro passou de 16,8 ms.

## 9. Decidido

1. **A duração: aprovada.** De 74 a 110 s, contra 19 a 27 s. Se for preciso encurtar, há dois caminhos: ler mais rápido (`REPLAY.reading`) ou cortar uma legenda das ondas.
2. **O número da decisão: D66.** O `main` já tinha a D64 (textos da interface) e a D65 (memória e cópias de segurança).
3. **Junção com a revisão de textos das outras telas:** feita. O ramo traz o `main` com a D64, e os dois lados de `Vigilia.tsx` e `identity/words.ts` ficaram. "Voltar ao Arquivo" segue a D64. Os rótulos "Ver reconstituição" e "Explorar o acontecimento" fecham o item que a D64 deixou em aberto.
4. **O motor publicado** regera os textos sozinho com o método 13 na próxima detecção, e remonta o Arquivo pela versão dos métodos (D63).
