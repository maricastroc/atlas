# Fase 0: prova técnica do globo

29 de novembro de 2026. **Encerrada.** A escolha do MapLibre com deck.gl foi aceita no mesmo dia (D0 em [decisoes.md](decisoes.md)).

> O Cesium foi removido do repositório depois desta fase. O código da comparação está no commit `035bef6`. Para repetir as medições do Cesium, volte a esse commit.

## Veredito

**MapLibre GL JS 6 com deck.gl 9.4 fica.** Com dados, câmera e técnicas equivalentes, os dois motores seguram 60 quadros por segundo no computador em todos os cenários, até com 50 mil trilhas. O MapLibre:
- abre de 24% a 48% mais rápido;
- usa cerca de um terço a menos de memória de GPU;
- tem 1,3 a 2,4 vezes mais folga antes de a taxa cair;
- baixa 40% menos JavaScript;
- é o único dos dois que chegou ao visual da proposta: noite primeiro, crepúsculo guiado pela iluminância, mapa vetorial com rótulos.

O custo é real: a vista de globo do deck.gl ainda é experimental, e encontrei quatro problemas do deck.gl que precisaram de contorno. O Cesium funcionou com menos código, mas impõe luz difusa, véu de atmosfera e um globo sem mapa vetorial.

O que falta para fechar: medir num celular intermediário. Não tenho como fazer isso daqui. O link pronto está no fim deste documento. Se o MapLibre não passar no celular, a decisão volta para a mesa com o número na mão.

## O que foi construído

- Monorepo pnpm com `apps/web` (Next.js 16.4.6) e `packages/core` (TypeScript puro, compartilhado com o motor da fase 1).
- Duas versões do mesmo globo, com a mesma interface e os mesmos dados:
  - `/`: MapLibre GL JS 6.20.0 com deck.gl 9.4.2.
  - `/cesium`: `@cesium/engine` 26.5.0, o motor do CesiumJS 1.147.0.
- Dia e noite calculados a cada quadro, crepúsculo por iluminância, luzes das cidades (NASA Black Marble 2016) só no lado noturno, atmosfera.
- Estação Espacial calculada no navegador com SGP4 a partir dos elementos OMM do CelesTrak, com meia volta para trás e meia para frente, e a indicação de quando está iluminada ou na sombra da Terra.
- Terremotos das últimas 24 horas do USGS, ao vivo, com a opacidade caindo com a idade e um pulso para os da última hora.
- Eixo do tempo de 24 horas atrás até 3 horas à frente: arrastar move o Sol, a Estação e o filtro dos terremotos. Tem teclado, botão "Agora" e reprodução a 10 minutos por segundo. A faixa futura aparece hachurada como previsão, e cada terremoto vira uma marca no eixo.
- Legenda com a origem de cada camada: real, histórico, calculado ou previsto, e sintético.
- Bancada de medição dentro da página, executor de benchmarks pelo protocolo de depuração do Chrome, capturas de tela e gravação local de resultados.
- 43 testes automatizados no núcleo: Sol, terminador, iluminância do crepúsculo, propagação orbital, sombra da Terra, relógio e sincronização das camadas, dados sintéticos e terremotos.

## Como foi medido

O protocolo completo, com tudo o que é igual entre os motores e como repetir, está em [medicoes/README.md](medicoes/README.md). Os dados brutos ficam em `medicoes/brutas/` e a consolidação em [medicoes/resumo.md](medicoes/resumo.md).

| Item | Valor |
|---|---|
| Computador | MacBook Air (Mac16,13), Apple M4 com GPU de 10 núcleos, 16 GB, sem ventoinha |
| Sistema | macOS 26.6.2 |
| Navegadores | Chrome 158.0.8127.37 (medições automatizadas), Safari 26.6.2 |
| Janela | 1280 × 673 pixels de CSS, razão 2, buffer de desenho 2560 × 1346 |
| GPU vista pelo WebGL | ANGLE (Apple, ANGLE Metal Renderer: Apple M4) no Chrome; "Apple GPU" no Safari |
| Build | `next build` de produção, servido por `next start` na mesma máquina |
| Repetições | A 60 Hz: 3 por cenário e motor, motores alternados, 15 s de pausa entre execuções. Sem limite: 1, com 20 s de pausa. Sessão longa: 1 de 20 min por motor |
| Carga do sistema durante as medições finais | entre 1,9 e 5,1 (média de 1 minuto) |

## Resultados

Tabela completa em [medicoes/resumo.md](medicoes/resumo.md). Abaixo, o essencial. "MapLibre" quer dizer MapLibre com deck.gl.

### Experiência real, Chrome a 60 Hz (mediana de 3 repetições)

| Cenário | Motor | QPS | p95 do quadro | 1º quadro | Cena pronta | Memória GPU (processo) | Heap JS |
|---|---|---|---|---|---|---|---|
| Cena base | MapLibre | 60,0 | 17,8 ms | 281 ms | 594 ms | 169 MB | 85 MB |
| Cena base | Cesium | 60,0 | 18,2 ms | 369 ms | 854 ms | 261 MB | 38 MB |
| 10 mil trilhas | MapLibre | 60,0 | 17,8 ms | 339 ms | 643 ms | 179 MB | 104 MB |
| 10 mil trilhas | Cesium | 60,0 | 17,7 ms | 485 ms | 939 ms | 287 MB | 59 MB |
| 50 mil trilhas | MapLibre | 60,0 | 17,7 ms | 521 ms | 889 ms | 265 MB | 179 MB |
| 50 mil trilhas | Cesium | 60,0 | 18,1 ms | 993 ms | 1.594 ms | 393 MB | 117 MB |

Os dois seguram a taxa da tela em todos os cenários, sem quadros acima de 33 ms. A diferença está em outros pontos:
- **Abertura:** o MapLibre abre de 24% a 48% mais rápido.
- **Memória de GPU:** o MapLibre usa um terço a menos.
- **Heap JavaScript:** o Cesium usa menos, de 40% a 55% do que o MapLibre usa. Não investiguei a causa. A memória total do processo de renderização ficou parecida nos dois (cerca de 1 GB). Só a imagem das luzes, decodificada em 8192 × 4096, ocupa 128 MB.

### Folga, Chrome sem limite de quadros (uma repetição, máquina livre)

| Cenário | MapLibre | Cesium | Razão |
|---|---|---|---|
| Cena base | 463 qps | 361 qps | 1,3 × |
| 10 mil trilhas | 345 qps | 225 qps | 1,5 × |
| 50 mil trilhas | 213 qps | 90 qps | 2,4 × |

É a medida que mais importa para o celular: quanto sobra de GPU e CPU no computador antes de a taxa cair. A vantagem do MapLibre cresce com a carga. O perfil aponta para os pontos em movimento: o deck.gl envia um buffer só, enquanto o Cesium atualiza 50 mil objetos `PointPrimitive` um a um em JavaScript. No perfil do Cesium com 50 mil trilhas, as conversões de coordenadas feitas ponto a ponto (`Cartesian3.fromDegrees` e uma conversão para cartográfico) somam 28% da thread principal.

### Trilhas largas com `TripsLayer`

Com 10 mil trilhas fica em 60 qps; com 50 mil cai para 30,6 qps, e 40% dos quadros passam de 33 ms. Serve para as poucas trilhas em destaque de um momento, não para milhares.

### Tamanho do que cada página baixa (Chrome, sem cache)

| | MapLibre | Cesium |
|---|---|---|
| JavaScript comprimido | 827 KB (670 KB na página e 156 KB no worker do mapa) | 1.416 KB |
| JavaScript descomprimido | 2,9 MB | 7,5 MB |
| Recursos próprios do motor | nenhum | 1,4 MB (tabelas de terreno e de orientação da Terra) |
| Tiles remotos na vista inicial | 3,2 MB (vetor, relevo e fontes) | 2,2 MB (relevo) |
| Luzes das cidades e dados | 1,3 MB | 1,3 MB |

Os números de JavaScript incluem React e Next, cerca de 120 KB comprimidos.

### Safari no computador

Os dois motores abrem e desenham no Safari 26.6.2, sem erros e sem perda de contexto WebGL. O desempenho é bem pior que no Chrome, e isso foi confirmado com cuidado:

| Teste no Safari, janela à frente e visível | QPS |
|---|---|
| Página mínima: só limpa um canvas WebGL de 2880 × 1450 a cada quadro | 59,9 |
| MapLibre, cena base, razão de pixels 2 | 23,6 |
| MapLibre, cena base, razão 1,5 | 28,3 |
| MapLibre, cena base, razão 1 | 28,3 |
| MapLibre, 10 mil trilhas | 25,5 |
| Cesium, cena base e 10 mil trilhas (rodada anterior) | 28,7 e 22,9 |

O Safari aguenta 60 qps sozinho, e baixar a resolução quase não muda nada. Então o custo não está nos pixels, está no trabalho por quadro: as chamadas WebGL. No WebKit atual, o WebGL roda num processo de GPU separado, e cada chamada atravessa essa fronteira. O MapLibre e o deck.gl fazem milhares de chamadas pequenas por quadro (tiles, camadas, uniformes), e o Cesium também. É a explicação mais provável, mas ainda não está provada com o perfilador do Safari.

Por que importa: o iPhone usa o mesmo WebKit. É o principal risco técnico que a fase 0 deixa, e a fase 1 começa por ele (ver [fase-1.md](fase-1.md)). As saídas prováveis, em ordem de custo:
- redesenhar só quando algo muda, e não a cada quadro; no estado Agora quase nada muda de um quadro para o outro;
- menos camadas no estilo;
- menos tiles por vista;
- juntar camadas do deck.gl.

Também conferi que não era aquecimento: o estado térmico do macOS ficou nominal durante as rodadas, e o modo de pouca energia estava desligado.

### Sessão longa

Vinte minutos por motor, com 10 mil trilhas, relógio a 600 vezes (cada execução atravessa mais de 8 dias de tempo simulado) e o roteiro de câmera repetido 20 vezes.

| | MapLibre | Cesium |
|---|---|---|
| Quadros | 72.002, nenhum acima de 33 ms, pior 18,8 ms | 72.002, nenhum acima de 33 ms, pior 18,8 ms |
| QPS no primeiro e no último terço | 60 e 60 | 60 e 60 |
| Tarefas longas, erros, contexto WebGL perdido | 0, 0, 0 | 0, 0, 0 |
| Processo de GPU depois dos 2 primeiros minutos | estável entre 124 e 142 MB (−0,2 MB/min) | estável entre 127 e 135 MB (−0,1 MB/min) |
| Processo de renderização | sobe até 510 MB nos 4 primeiros minutos e depois fica entre 478 e 548 MB | entre 433 e 488 MB depois do pico inicial |
| Heap JS | oscila entre 60 e 117 MB, sem tendência | oscila entre 48 e 89 MB, sem tendência |

Nenhum dos dois mostrou vazamento em 20 minutos. O crescimento inicial combina com o cache de tiles enchendo, mas não isolei isso. Sessões de horas, como um modo TV, ficam para medir quando existirem.

### Contra os critérios definidos antes de medir

| Critério | Alvo | MapLibre | Cesium |
|---|---|---|---|
| QPS no computador, cena base | 55 ou mais | 60 (folga até 463) | 60 (folga até 361) |
| QPS no computador, 10 mil trilhas | 50 ou mais | 60 (folga até 345) | 60 (folga até 225) |
| Primeiro quadro no computador | até 2,5 s | 0,28 s | 0,37 s |
| JavaScript da rota, comprimido | até 800 KB | 827 KB: passa 3%, ou 670 KB sem o worker | 1.416 KB: não passa |
| Celular intermediário | 30 qps, 24 com carga, 4 s até o 1º quadro | pendente | pendente |

O primeiro quadro foi medido com o servidor na mesma máquina. Em rede real, soma o tempo de baixar o JavaScript e a imagem de 1,3 MB.

### Medições descartadas

Duas rodadas anteriores foram jogadas fora:
- **Erros meus de implementação no MapLibre.** O objeto de dados das trilhas era recriado a cada quadro, as posições iam com dois componentes, e o MapLibre usava `TripsLayer` enquanto o Cesium usava linhas finas.
- **Máquina ocupada.** A carga do sistema estava entre 15 e 47, com outros programas pesados abertos e o `kernel_task` alto. Nessas condições, a mesma cena variou de 173 a 441 qps. Os números acima são de quando a carga estava entre 2 e 5, e o executor agora registra a carga em cada execução.

## Qualidade visual

As imagens abaixo foram capturadas pelo executor no Chrome, com o mesmo instante e a mesma câmera nos dois motores. À esquerda, MapLibre com deck.gl. À direita, Cesium.

| Vista | MapLibre e deck.gl | Cesium |
|---|---|---|
| Globo inteiro, 17:15 UTC | ![](fase-0/imagens/globo-maplibre.jpg) | ![](fase-0/imagens/globo-cesium.jpg) |
| Pôr do sol no Nordeste, 20:30 UTC | ![](fase-0/imagens/terminador-maplibre.jpg) | ![](fase-0/imagens/terminador-cesium.jpg) |
| Europa à noite, 21:30 UTC | ![](fase-0/imagens/europa-maplibre.jpg) | ![](fase-0/imagens/europa-cesium.jpg) |
| Terremotos no Pacífico | ![](fase-0/imagens/pacifico-maplibre.jpg) | ![](fase-0/imagens/pacifico-cesium.jpg) |
| 10 mil trilhas sintéticas | ![](fase-0/imagens/carga-maplibre.jpg) | ![](fase-0/imagens/carga-cesium.jpg) |

**MapLibre e deck.gl.** O terminador cai onde o cálculo diz: às 17:15 UTC, a África Ocidental ainda está de dia e o crepúsculo avança sobre a Nigéria. A transição é gradual, guiada pela iluminância. As luzes acendem no crepúsculo civil e ficam quentes, cor de lâmpada de sódio. O mapa vetorial mantém costas, fronteiras e rótulos nítidos de perto, e de noite os rótulos continuam legíveis sobre o escuro. Ponto fraco: o halo da atmosfera é discreto, porque a atmosfera nativa não separa halo de véu.

**Cesium.** O halo da atmosfera no limbo é o mais bonito dos dois. O resto pesa contra:
- A iluminação difusa deixa no escuro regiões com o Sol a 20° de altura. Às 17:15 UTC, a África Ocidental aparece com luzes de cidade acesas em plena tarde.
- O lado do dia fica estreito e estourado perto do limbo.
- O Black Marble aparece com o terreno azulado original.
- Sem mapa vetorial, não há fronteiras nem rótulos.

Dá para ajustar, mas cada ajuste é um material de globo escrito à mão, o mesmo trabalho que o MapLibre pediu, só que lutando contra os padrões do motor.

Para o tom que a proposta pede (noite primeiro, crepúsculo como faixa suave, dados como luz, sem cara de software de SIG), o MapLibre com shader próprio chegou mais perto já na primeira versão.

## Complexidade de implementação

Os dois motores recebem exatamente o mesmo quadro do núcleo (Sol, Estação, terremotos, trilhas) e a mesma pose de câmera. O que muda é o código de cada adaptador.

| | MapLibre e deck.gl | Cesium |
|---|---|---|
| Linhas do adaptador | 848 (motor 302, shader de noite 233, trilhas 141, estilo 120, câmera 52) | 389 (motor 278, trilhas 111) |
| Shaders próprios | Noite e crepúsculo, luzes, ocultação do lado de trás, trilhas com fade por tempo | Trilhas com fade por tempo |
| Dia e noite | Feito por nós | Nativo, mas com o modelo de luz dele |
| Atmosfera | Nativa, sem controle artístico | Nativa, boa no limbo |
| Mapa de estilo próprio, fronteiras, rótulos | Nativo, vetorial | Não tem |
| Relógio e linha do tempo | Feito por nós no núcleo | Nativo (usamos o nosso, para os dois motores) |
| Dados em movimento | Atributos binários do deck.gl, enviados direto à GPU | `PointPrimitiveCollection`, uma chamada por ponto por quadro |
| Configuração no Next | Copiar o worker para `public/` | Copiar 8,5 MB de recursos e definir `CESIUM_BASE_URL` |
| Armadilhas que custaram tempo | Dez (lista abaixo) | Três |

O Cesium entrega mais pronto, mas cada coisa pronta veio com uma escolha estética que o Atlas não quer: iluminação difusa, véu de atmosfera de solo, mapa sem rótulos. No MapLibre o trabalho é maior, mas o resultado é o que a proposta pede: o lado noturno, o crepúsculo e o mapa são nossos.

## Precisão científica

Os cálculos estão no núcleo, com testes que comparam contra referências independentes, não contra o próprio código.

| O quê | Referência | Tolerância | Resultado |
|---|---|---|---|
| Declinação do Sol nos equinócios e solstícios de 2024 | Horários publicados pelo USNO | 0,02° | passa |
| Longitude do ponto subsolar ao meio-dia UTC em 11/02 e 03/11 | Equação do tempo (−14,2 e +16,4 min) | 0,15° | passa |
| Ponto subsolar em 2.000 instantes de 1990 a 2045 | Algoritmo do NOAA implementado à parte no teste | 0,02° em latitude e 0,05° em longitude | passa |
| Pôr do sol em Londres em 20/06/2024, 20:21 UTC | Horário publicado | 0,3° de altura do Sol | passa |
| Terminador e faixas de crepúsculo (0°, −6°, −12°, −18°) | Definição geométrica | 10⁻⁶ ° | passa |
| Iluminância do crepúsculo | Níveis de referência: cerca de 400 lux no pôr do sol, 3 lux no fim do civil, menos de 0,01 lux no fim do náutico | ordem de grandeza | passa |
| Órbita da Estação: altitude, latitude máxima igual à inclinação, passo contínuo, período entre cruzamentos do equador | Elementos OMM do CelesTrak e mecânica orbital | 1% no período | passa |
| Sombra da Terra sobre a Estação | Modelo cilíndrico independente, e o ângulo de mergulho do horizonte visto a 420 km | 99% de concordância; penumbra abaixo de 30 s | passa |
| Relógio e sincronização | Sol, Estação e janela de terremotos calculados no mesmo instante, inclusive ao arrastar | exato | passa |

Uma checagem extra veio de graça: o Cesium calcula a posição do Sol por um caminho próprio (Simon 1994 e a transformação ICRF para o referencial fixo). A diferença entre a direção dele e a nossa ficou em 0,005°.

O que não é preciso e está dito na interface: a posição da Estação vem de elementos com idade (a legenda mostra "elementos de há 21 h"), o Black Marble é de 2016, e a iluminância do crepúsculo é uma curva típica de céu limpo, sem nuvens nem Lua.

## Problemas e limitações encontrados

Em ordem de impacto para as próximas fases.

### MapLibre e deck.gl

1. **O MapLibre não tem dia e noite.** Tudo do lado noturno é shader próprio: uma malha esférica de 2° em lon e lat que calcula a altura do Sol por pixel, escurece pela iluminância e acende o Black Marble. Funciona bem e dá controle total, mas é código nosso para manter.
2. **A atmosfera do MapLibre não é ajustável.** É um espalhamento físico com parâmetros fixos, desenhado como véu por cima do globo inteiro. Com intensidade 1 ele apaga o mapa do lado do dia. Ficou em 0,3 longe e 0,55 perto do horizonte, e o halo ficou discreto. Ela segue o Sol pela propriedade `light` com âncora no mapa, mas a conversão não está documentada: tirei do código-fonte. Uma atmosfera própria, como a proposta previa, fica para a fase 3.
3. **O deck.gl não esconde o que está atrás do globo.** Foi preciso uma segunda passada da malha só no buffer de profundidade. E o MapLibre dá a cada grupo de camadas uma faixa própria de profundidade, então todas as camadas do deck.gl precisam ficar no mesmo grupo.
4. **A ordem dos vértices da malha sai invertida na projeção de globo do deck.gl.** Com o recorte de faces padrão, o hemisfério visível era descartado e aparecia a noite do lado de trás. Descobri comparando a captura com o horário: às 17:15 UTC a Europa aparecia de dia.
5. **O `DataFilterExtension` do deck.gl 9.4.2 filtra tudo em silêncio.** Com `filterSoftRange`, o bloco de uniformes não bate com o do luma.gl 9.4.2 (só aparece um aviso em modo de depuração) e nenhum terremoto era desenhado. Troquei por opacidade calculada na CPU, igual ao Cesium. Para 336 pontos o custo é desprezível. Para milhares de pontos filtrados por tempo, vale testar de novo na versão seguinte.
6. **O MapLibre 6 não acha o próprio worker quando empacotado.** O caminho é resolvido por `import.meta.url`, que o Next reescreve. Resolvi copiando o worker para `public/` e chamando `setWorkerUrl`.
7. **`renderWorldCopies: false` prende a longitude do centro no globo.** A vista do Pacífico (170°) aparecia centrada em 110°. Removido.
8. **Tipos e realidade divergem em lugares pequenos:** `colorMask` é tipado como número no luma.gl e espera uma lista de quatro valores. O rótulo da Estação usa a API privada `_deck` para projetar um ponto com altitude.
9. **O `TripsLayer` é caro para muitas trilhas.** Ele desenha cada segmento como uma faixa larga com junções. Com 50 mil trilhas a 60 Hz, fez 30,6 qps, contra 60 qps das linhas finas com a mesma técnica do Cesium (D13 em [decisoes.md](decisoes.md)). Na primeira rodada eu tinha comparado `TripsLayer` contra linhas finas no Cesium, o que fazia o MapLibre parecer duas vezes mais lento. Corrigi antes das medições finais.
10. **O deck.gl tem um caminho lento silencioso para posições com dois componentes.** Ele completa o terceiro componente em JavaScript, ponto por ponto, a cada atualização (D14).
11. **O Black Marble pronto mais recente é de 2016**, até o nível 8 (cerca de 600 m por pixel). De perto as luzes borram. Composições anuais mais novas só existem em HDF5.

### Cesium

1. **Não desenha os estilos vetoriais do MapLibre.** O lado do dia ficou só com o relevo raster do Natural Earth, sem fronteiras, costas nítidas ou rótulos. Ter isso exigiria um servidor de tiles raster próprio ou GeoJSON desenhado como polilinhas.
2. **A iluminação é difusa e escurece antes do pôr do sol.** Às 20:30 UTC, com o Sol se pondo em Fortaleza, o Nordeste já aparece de noite com as luzes acesas. Mudar o modelo de crepúsculo exige um material de globo próprio, que é a mesma quantidade de shader que o MapLibre pediu.
3. **Os padrões escondem a noite.** A atmosfera de solo cobre as luzes das cidades, e perto da superfície (menos de 10 mil km) a iluminação é desligada e tudo fica claro. Foi preciso desligar a atmosfera de solo e mudar quatro distâncias de transição.
4. **Linhas de 1 pixel.** O WebGL não desenha linhas mais largas. Trilha larga no Cesium exige `PolylineCollection`, que é atualizada pela CPU, ou uma primitiva própria que gere as faixas.
5. **Recursos estáticos e configuração própria:** 8,5 MB de workers, texturas e dados copiados para `public/cesium` e a variável global `CESIUM_BASE_URL`.

### Do projeto e das fontes

1. **O `satellite.js` 7.2 trava o build de produção.** O ponto de entrada reexporta um runtime WebAssembly com threads que importa módulos do Node. O webpack falha com erro claro. O Turbopack trava sem erro e sem uso de CPU. Resolvido com um patch do pnpm (D11 em [decisoes.md](decisoes.md)).
2. **O build dependia do Google Fonts** e travou com as conexões IPv6 abertas sem resposta. As fontes agora ficam no projeto.
3. **Os elementos orbitais envelhecem.** A fixture tem época em 28/11 21:05 UTC. A posição calculada se afasta da real com os dias, e a legenda mostra a idade dos elementos. Na fase 1 o motor baixa elementos novos no máximo a cada 2 horas, como o CelesTrak pede.
4. **Memória de GPU não é exposta pelos navegadores.** Usei a memória residente do processo de GPU do Chrome como aproximação. No M4 a memória é unificada, então ela inclui texturas e buffers. O Safari não expõe nem o heap JavaScript.
5. **O painel de navegador embutido do app desacelera a página quando está oculto.** Por isso todas as medições foram feitas no Chrome do sistema, aberto pelo executor.

## Recomendação

**Usar MapLibre GL JS 6 com deck.gl 9.4 nas próximas fases. Tirar o Cesium do repositório.**

Os motivos, pelos cinco eixos pedidos:

1. **Desempenho.** Empate na experiência a 60 Hz. Com folga, o MapLibre ganha 1,3 vez na cena base e 2,4 vezes com 50 mil trilhas. A folga é o que vira quadro estável no celular.
2. **Memória.** O MapLibre usa cerca de um terço a menos de memória no processo de GPU. O Cesium usa menos heap JavaScript. No celular, a GPU é o recurso mais escasso.
3. **Qualidade visual.** O MapLibre entregou o lado noturno, o crepúsculo e o mapa com o tom da proposta. O Cesium só chegaria lá reescrevendo o material do globo e brigando com os próprios padrões. O ponto em que o Cesium é melhor, o halo da atmosfera, é o próximo shader próprio a fazer.
4. **Complexidade.** O Cesium pediu menos código, mas o código a mais no MapLibre é exatamente a identidade visual do produto, que seria preciso escrever de qualquer jeito. O Cesium ainda carrega 1,7 vez mais JavaScript e 1,4 MB de recursos.
5. **Limitações técnicas.** O lado de risco do MapLibre com deck.gl é real: a vista de globo do deck.gl ainda é experimental. Nesta fase achei a ordem de vértices invertida, a ocultação do lado de trás que não vem pronta, o `DataFilterExtension` quebrado e caminhos lentos silenciosos. Todos foram contornados, e o núcleo testado e a interface `GlobeEngine` isolam o resto do código. O Cesium não teve esse tipo de problema, mas tem limites de produto (sem mapa vetorial, luz difusa) que não são bugs e não vão mudar.

**Condições para a decisão valer:**
- Versões fixas no catálogo do pnpm. Toda atualização do deck.gl ou do MapLibre passa pelas capturas de `shot.ts` e pelos benchmarks antes de entrar.
- Medir no celular intermediário antes de começar a fase 1. Se o MapLibre não segurar 30 qps na cena base ou levar mais de 4 s até o primeiro quadro, a decisão volta para a mesa com esse número.
- Manter a interface `GlobeEngine` como fronteira. Se o deck.gl 10 mudar a vista de globo, a troca fica num só lugar.

**O que eu faria na fase 1 por causa do que vi aqui:**
- Trilhas de replay como linhas finas com tempo por vértice (D13), e trilhas largas só para o objeto em destaque.
- Posições ao vivo como buffers binários de três componentes, interpolados na GPU entre atualizações do servidor.
- Uma atmosfera própria sobre o globo do MapLibre, entre a fase 1 e a 3, porque é o maior ganho visual que falta.

## Pendências

1. **Celular intermediário.** Não tenho como medir no seu aparelho. Com `pnpm bench:serve` rodando e o celular no mesmo Wi-Fi, um único link roda a cena base e a carga de 10 mil trilhas em sequência e grava tudo em `docs/medicoes/brutas/` (o endereço está no fim deste documento). Os critérios do celular só podem ser fechados com esse número.
2. **Android.** Também depende de um aparelho real.
3. **Desempenho no WebKit** (Safari e iPhone). Confirmado como risco real. Vai para o começo da fase 1.
4. **Simulador do iOS.** Não abriu pela integração porque o sistema aponta para as ferramentas de linha de comando em vez do Xcode. Para liberar, rode `sudo xcode-select -s /Applications/Xcode.app/Contents/Developer`. O teste num iPhone real, pelo link abaixo, vale mais.
5. **Atmosfera própria** no MapLibre, para ter halo sem véu. Fica para a fase 3, como a proposta previa.
6. **Issue no `satellite.js`** pedindo uma entrada sem WebAssembly, para poder tirar o patch.
7. **Revalidar o `DataFilterExtension`** na próxima versão do deck.gl, porque ele é o caminho natural para filtrar milhares de objetos por tempo na GPU.

## Como medir no seu celular

1. No computador, rode `pnpm bench:serve` e deixe o terminal aberto.
2. Com o celular no mesmo Wi-Fi, abra o link abaixo (troque o endereço se o IP do computador mudar):

   `http://192.168.0.134:3000/?bench=scene&suite=load-10k`

3. Deixe a tela ligada, sem tocar, por uns 3 minutos. A página roda os dois cenários em sequência e grava cada resultado em `docs/medicoes/brutas/`.
4. Depois rode `node scripts/bench/summarize.ts` para atualizar o resumo.

Funciona no Safari do iPhone e no Chrome do Android. O modelo do aparelho não aparece no resultado (os navegadores escondem), então anote qual foi.
