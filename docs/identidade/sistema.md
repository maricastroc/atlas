# Sistema de identidade do Atlas

Consolidado em 30/11/2026, depois de duas rodadas de estudo (D17 a D19 em [decisoes.md](../decisoes.md)). O histórico das rodadas está no [README](README.md) e as pranchas ficam na [tela de design](https://claude.ai/artifact/M5PatmLZk8HwG2H1yfKNqi).

O protótipo de referência é a rota `/estudo` do app. Quando este documento e o protótipo discordarem, vale o protótipo, e este documento é corrigido.

## O princípio

**A Vigília é a fotografia. A Prancha é a página.**

- A Vigília é o planeta fotografado agora: escuro, em ângulo, com o horizonte no quadro. A imagem ocupa tudo e o texto entra como legenda.
- A Prancha é a página em que o mesmo planeta é anotado: papel, hemisfério inteiro, norte para cima, texto com notas.
- O globo, a letra e as marcas das três bases são os mesmos nos dois mundos. Um gesto leva de um ao outro sem trocar de tela.

Três regras decorrem daí:

1. **Todo efeito visual tem um motivo físico ou narrativo que cabe em uma frase.** Sem motivo, sai.
2. **O que é escolha de imagem é declarado.** Hoje são duas: a atmosfera tem a espessura ampliada e a imagem de dia é uma composição sem nuvens.
3. **A cor vem da luz do planeta.** A interface tem um acento por mundo e mais nada.

## Onde mora no código

| O quê | Arquivo |
|---|---|
| Cores, letras e traços das bases | `apps/web/src/identity/tokens.css` |
| Fontes hospedadas | `apps/web/src/identity/fonts.ts` e `identity/fonts/` |
| Rampa de cor da luz do dia | `apps/web/src/identity/light.ts` |
| Tratamentos do globo `vigilia` e `prancha`, e a mistura entre os dois | `apps/web/src/engines/maplibre/looks.ts` |
| Tratamentos que ficaram só como estudo | `apps/web/src/engines/maplibre/looks-study.ts` |
| Direção de câmera, replay e fusão | `apps/web/src/vigilia/director.ts` |

Um elemento entra no sistema com o atributo `data-atlas-theme="vigilia"` ou `data-atlas-theme="prancha"`. As variáveis de cor mudam sozinhas.

O motor usa o tratamento `vigilia` quando ninguém pede outro. A tela da fase 0, em `/`, continua com o tratamento e as fontes antigas até ser trocada na etapa 4 da fase 1.

## Cor

| Nome | Valor | Uso |
|---|---|---|
| Noite | `#01030a` | Fundo da Vigília. É o preto do espaço, sem gradiente |
| Tela | `#f1ece2` | Texto e traços na Vigília |
| Névoa | `#b9c0cb` | Texto secundário na Vigília |
| Tela apagada | `#f1ece2` a 62% | Legendas discretas na Vigília, como a do eixo |
| Sódio | `#ffbe6e` | Único acento da Vigília: o momento escolhido, o cursor do eixo, o primeiro rótulo |
| Papel | `#efe9db` | Fundo da Prancha |
| Tinta | `#1c2a3f` | Texto e traços na Prancha, e a aguada da noite |
| Tinta suave | `#55617a` | Texto secundário na Prancha |
| Ouro | `#f6c860` | Luzes das cidades na Prancha |
| Cinábrio | `#b5361e` | Único acento da Prancha: tremores, frente de onda, números das notas |

A luz do dia tem uma rampa própria, usada no eixo: noite, crepúsculo, aurora, dia. As cores saem da altura do Sol e ficam em `identity/light.ts`.

## Letra

Três famílias, hospedadas no projeto, todas com licença OFL. O texto da licença e o aviso de copyright de cada uma ficam ao lado dos arquivos de fonte.

| Papel | Família | Como |
|---|---|---|
| Título | Newsreader 400 | De 34 a 62 px, entrelinha 1,02, espaçamento −0,014 em. Caixa normal, nunca tudo em maiúsculas |
| A voz que narra | Newsreader itálico | De 16 a 20 px no cartão, de 19 a 26 px na legenda do replay |
| Leitura | Newsreader 400 | 17 px, entrelinha 1,5, na folha da Prancha |
| Número de fato | Newsreader 400 | 30 px no cartão, 34 px na folha |
| Rótulo e ação | Archivo Narrow 600 | 12 a 13 px, maiúsculas, espaçamento 0,16 a 0,2 em |
| Texto de apoio | Archivo Narrow 400 | 15 px na legenda dos números, 13,5 px nas notas |
| Tempo e medida | Fragment Mono | 12 a 13 px. No código de tempo do replay, de 34 a 56 px |

Nenhum texto fica abaixo de 12 px, nem no celular (D45). A Archivo Narrow é estreita e, em maiúsculas espaçadas, abaixo disso a letra mal passa de 7 px de altura.

Sobre o globo, todo texto da Vigília leva um halo escuro e difuso (`--halo`). É a convenção dos mapas para pôr nome sobre imagem: some sobre o fundo escuro e só aparece onde a terra é clara, sem escurecer a fotografia. A Prancha tem fundo próprio e não usa halo (D45).

O nome fica em Archivo Narrow, maiúsculas, espaçamento 0,42 em, seguido do subtítulo fixo "o planeta agora" em Newsreader itálico. Ao lado, um disco mostra quanto do hemisfério à vista está iluminado.

Abaixo do nome fica a categoria em exibição, hoje "Terremotos" (D64):
- **A letra:** Archivo Narrow 600, maiúsculas, 12,5 px, espaçamento 0,2 em.
- **A marca:** sob o disco fica a marca da categoria, o mesmo anel com núcleo e halo que o globo desenha em cada terremoto, na cor sódio. Ela também serve de legenda dos marcadores.
- **No celular,** "Buscar" fica na linha de baixo.
- **Novas categorias** entram na mesma linha, com a ativa em destaque.

## As três bases

Vale o que a D16 decide. O traço é o mesmo no cartão, no eixo, sobre o globo e nas notas da Prancha.

| Base | Traço | Verbo |
|---|---|---|
| Observado | Cheio, 3 px | "foi registrado" |
| Calculado | Fino e contínuo, 1 px | "fica a", "equivale a" |
| Reconstrução aproximada | Tracejado, 2 px, com ≈ | "deve ter chegado por volta de" |

Sobre o globo, a frente de onda é só a linha tracejada. Não leva brilho nem preenchimento.

No cartão, o nome da base aparece ao lado da legenda do número: no computador, ao passar o cursor; no celular, sempre, porque lá não há cursor e só um número aparece (D45).

## O globo

Os números ficam em `looks.ts`. Aqui fica o motivo de cada escolha.

**Vigília**
- **Base de dia:** Blue Marble da NASA com relevo e batimetria, um pouco dessaturado. O fundo do mar mostra dorsais e fossas, que é onde a terra treme.
- **Atmosfera:** uma casca calculada pelo raio de visão. Azul no limbo de dia, quente onde o Sol está baixo, uma linha fina de brilho do ar à noite. A espessura é de 150 km, ampliada em relação aos cerca de 100 km visíveis numa foto.
- **Dia e noite:** o escurecer segue a altura do Sol em cada ponto e termina em −9°. Não há faixa colorida desenhada no terminador. O véu azul do crepúsculo saiu da Vigília em 01/12/2026 (D44).
- **Estação Espacial:** só em Agora, com os últimos 6 minutos da trajetória, o ponto e o nome. Fora de Agora, a órbita de agora não tem relação com o que se vê (D44).
- **Luzes:** Black Marble de 2016, em tom de sódio, com núcleo mais branco nas áreas mais intensas e um halo curto.
- **Tremores:** anel fino, núcleo e um halo leve. Abaixo de magnitude 2,5, sem o anel.
- **Arquivo:** o globo mostra só o que o título descreve, e a lista leva os mesmos numerais no globo (D46). Um anel por tremor, com tamanho e brilho pela magnitude. O raio vai de 2,2 px (6,5) a 18 px (9,5), e a linha de 45% a 100%. Os maiores ficam por baixo, com preenchimento leve, para não cobrir os menores. Um contorno escuro deixa os menores visíveis sobre terra clara (D45).

**Prancha**
- Terra e mar em papel, relevo em cinza, litoral em tinta, fronteiras tracejadas e gratícula a cada 15°.
- A noite é uma aguada de tinta a 50%, para o mapa continuar legível. As luzes viram ouro.
- Sem atmosfera.

A passagem de um tratamento para o outro mistura todos os valores ao vivo, no mesmo globo.

## Câmera

- **Abertura:** sobre o acontecimento em destaque quando há um momento atual, a 9.000 km e inclinada 30°. A câmera vai até ele uma vez, quando os dados chegam, e as atualizações não a movem (D48). Sem momento atual, sobre a linha do anoitecer, calculada pela posição do Sol (99° a leste do ponto subsolar, 34° N), a 6.600 km, inclinada 45° e olhando para o lado da noite. É onde as cidades estão acendendo.
- **Momento:** perto e em ângulo, de 760 a 3.300 km, inclinada de 50° a 56°, com o horizonte no quadro. Cada momento escolhe para onde olha.
- **Prancha:** hemisfério inteiro centrado no acontecimento, a 19.000 km, sem inclinação, norte para cima.
- **Arquivo:** hemisfério inteiro no centro que mostra mais itens da lista, a 21.000 km, ou a 42.000 km no celular, sem inclinação. Vira quando a lista muda e quando alguém seleciona um item, nunca só com o cursor (D46).
- **Parada:** depois de 9 s sem toque, deriva lenta de 0,32° por segundo em torno do ponto central.
- Qualquer toque no globo interrompe a câmera dirigida.

## Movimento

A curva é uma só: `cubic-bezier(0.22, 0.61, 0.36, 1)`. A interface só anima `transform` e `opacity` (D15).

| Movimento | Duração | O que acontece |
|---|---|---|
| Voo até um momento | De 1,6 a 5,1 s, conforme a distância | Arco de grande círculo, a câmera sobe no meio, e o relógio viaja junto. Para datas distantes o globo gira só até a hora do dia e a data troca na chegada |
| Reconstituição | 19 s | 2 s antes da ruptura, depois o tempo acelera de 6 para 50 vezes. A câmera recua junto com a onda P. Termina aos 11 min 13 s, com a onda a 70° do epicentro |
| Vigília para Prancha | 1,6 s no globo, 2,4 s na câmera | Os letreiros saem, a luz troca, a folha entra pela direita, os letreiros voltam |
| Entrada de um cartão | 0,9 s | Sobe 14 px e aparece |
| Sonda | Imediata | Segue o cursor. Some ao arrastar |

## O eixo de luz

De cima para baixo:

1. **Bandeira:** a hora do cursor e quanto falta para agora. No replay, o código de tempo.
2. **Hastes:** um tremor cada, com altura pela magnitude. Os momentos levam o numeral em itálico e são clicáveis.
3. **Faixa:** a luz do lugar ao longo do tempo. Em Agora, o lugar é o centro da imagem e muda quando o globo gira. Num momento, é o epicentro.
4. **Horas:** no relógio de quem olha em Agora, no relógio do lugar num momento de arquivo.

O que ainda não aconteceu fica hachurado. O eixo muda de escala sem mudar de forma: 27 horas em Agora, 24 horas num momento de arquivo, 13 minutos no replay.

A legenda acima do eixo tem duas partes (D64):
- **O rótulo:** em maiúsculas, diz o que o eixo mostra.
- **A explicação:** em Newsreader itálico de 14 px, diz como ler as barras e as cores.
- **No celular,** a legenda fica escondida.

## Texto

- Frases simples, sem travessão. Separador de rótulo: ponto mediano.
- Título em caixa normal, com sujeito e verbo quando der ("A terra se rompe sob a península de Noto").
- A linha de apoio dá o número e a luz do lugar ("Eram 4h35 no Ceará, ainda noite").
- Todo número do texto existe nos fatos do momento e leva a marca da base.
- Tom calmo e curioso. Nada de alerta, nada de estimativa de danos.
- **Vocabulário da interface (D64):**
  - **"Terremotos",** não "tremores". Os títulos gerados podem usar "tremor" para os menores.
  - **Os tipos** se chamam "Terremoto notável", "Terremoto e réplicas" e "Enxame sísmico".
  - **As contagens de lugares** usam "acontecimentos sísmicos".
  - **"Momento"** só aparece onde um título ao lado explica a palavra.
  - **Nada de "motor"** nos avisos: quem lê vê "os dados".

## O que não entrou

- **Traço:** a terceira direção da primeira rodada.
- **Anil:** tratamento mais frio. Fica no meio do caminho entre o Natural e a Gravura.
- **Títulos em didone:** perdem leitura sobre a imagem.
- **Gravura:** preto e branco com luzes em ouro. Não é a identidade, mas fica guardada como candidata para o Arquivo. Sem decisão.

Anil, Gravura e a didone continuam abertos em `/estudo` por parâmetro, para consulta: `?v=anil`, `?v=gravura`, `?tipo=didone`. Os tratamentos da primeira rodada, a Traço entre eles, abrem na tela antiga com `/?look=traco-r1`, `/?look=vigilia-r1` e `/?look=prancha-r1`.

## Em aberto

- **Hospedagem da imagem de dia.** O protótipo busca os tiles direto no GIBS da NASA. Antes de publicar, precisa de uma cópia nossa (R2) e de uma decisão registrada.
- **Sonda por teclado e por toque.**

## Fechado na revisão da fase 1

- **Ícones dos tipos de momento:** não voltam. O rótulo basta, e o globo já desenha o padrão de cada tipo (D51).
- **Sonda de 10 s no Safari:** 60 e 59 quadros por segundo na onda 3. As sondas seguintes rodam no Chrome sem janela.
- **Celular:** desenhado no R17 (D47).
- **Contraste sobre a imagem:** medido nos piores casos, de dia sobre deserto, e resolvido com o halo nas letras (D45).
- **Movimento reduzido:** voos instantâneos (D46, D48) e a reconstituição em cinco quadros fixos, com corte seco (D55).
