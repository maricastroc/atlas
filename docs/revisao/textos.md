# Textos da interface

02/12/2026. **Aprovada com os nomes completos dos tipos e consolidada no mesmo dia (D64).**

As capturas são do Chrome sem janela, com os mesmos dados do motor local, e estão em [capturas-textos](capturas-textos/):
- `antes/` e `depois/`: desktop de 1440 × 900 e celular de 390 × 844;
- `comparar/`: os pares lado a lado;
- `depois/notebook-*`: só depois, em 1280 × 720, para conferir a altura.

Para ver ao vivo: http://localhost:3001/.

## Resumo

- **A categoria tem rótulo próprio.** "Terremotos" fica logo abaixo de "Atlas", com a mesma marca que o globo desenha em cada terremoto. Ele vem de uma lista de categorias, pronta para receber as próximas.
- **As 9 substituições pedidas entraram.** Duas foram ajustadas, e o motivo está na tabela da seção 2.
- **A frase da faixa de luz** ficou quase certa, mas precisou de dois ajustes (seção 3).
- **A revisão geral** troca "tremores" por "terremotos" e tira "o motor" dos avisos. Os tipos de momento passam a dizer o que são, e os eixos explicam o que mostram (seção 4).
- **Ajustes de distribuição:** a seção 5 lista o que mudou de lugar para os textos caberem. Nenhum algoritmo mudou.
- **Verificação:** tipos e 208 testes passam. A sonda de 10 s deu 60 qps em Agora, no Arquivo e com o Japão. No celular, nada se sobrepõe de 320 a 430 px.

## 1. O rótulo da categoria

![Agora no desktop](capturas-textos/comparar/desktop-agora.jpg)

- **Onde fica:**
  - **No desktop,** numa segunda linha do cabeçalho. "Atlas | o planeta agora | Buscar um lugar" continua igual na primeira.
  - **No celular,** na linha abaixo de "Atlas". "Buscar" desceu uma linha e ficou sob o rótulo.
- **A marca:** um anel fino com núcleo e um halo leve, na cor sódio. É o desenho de cada terremoto ao vivo sobre o globo.
  - **O motivo é narrativo:** o rótulo também serve de legenda dos marcadores.
  - **Não reabre a D51,** que trata de ícones para os tipos de momento (notável, sequência). Aqui a marca é da categoria.
- **O formato:** a categoria é a "editoria" em vigor, não um enfeite. Com mais categorias, a mesma linha vira a lista delas, com a ativa em destaque.
- **No código:**
  - `CATEGORIES` e `CATEGORY` em `identity/words.ts`. Cada categoria tem o nome, o título da coluna recente e a unidade de contagem ("acontecimento sísmico");
  - o componente `CategoryLabel` em `vigilia/ui/Chrome.tsx`.

![Agora no celular](capturas-textos/comparar/celular-agora.jpg)

## 2. As substituições pedidas

| Onde | Antes | Depois | Observação |
|---|---|---|---|
| Legenda do eixo dos anos | Momentos do arquivo, por ano · a altura é a magnitude · antes de 1973, só os de 6,5 ou mais | **Terremotos do Arquivo por ano** · *A altura das barras indica a magnitude. Em âmbar, os que tiveram uma sequência de réplicas.* | **Acréscimo:** a cor âmbar das barras não era explicada em lugar nenhum. A limitação de 1973 ficou só na nota |
| Dica de um país no Arquivo | Os maiores desde 1900, de magnitude 7 ou mais. Toque no eixo para ver um ano. | Os maiores terremotos desde 1900, com magnitude 7 ou mais. Selecione um ano na linha do tempo para explorá-lo. | Igual ao pedido |
| Nota de um país | O país de cada momento é o da cidade de referência… | Os terremotos são associados ao país da cidade de referência. Quando não há um país identificado… | Igual ao pedido, agora dentro de "Sobre os dados" |
| Nota do catálogo | De 1900 a 1972, o catálogo usado só tem tremores de magnitude 6,5 ou mais. | Entre 1900 e 1972, o catálogo histórico utilizado inclui apenas terremotos de magnitude 6,5 ou superior. | Igual ao pedido, em "Sobre os dados" |
| Legenda do eixo em Agora | Tremores de magnitude 3,5 ou mais nas últimas 24 horas · a cor é a luz do dia no centro da imagem | **Terremotos de magnitude 3,5 ou mais nas últimas 24 horas** · *A altura das barras indica a magnitude. A cor da faixa mostra o dia e a noite, hora a hora, no centro do que você vê.* | **Ajustada:** a frase sugerida não descrevia a faixa com precisão (seção 3) |
| Título da coluna em Agora | Momentos recentes | Atividade sísmica recente | Igual ao pedido |
| Botão para o Arquivo | Os maiores desde 1900 | Os maiores terremotos desde 1900 | **Ajustada na forma:** cabe numa linha com espaçamento de 0,16 em, dentro da faixa do sistema (0,16 a 0,2 em) |
| Contagem de um lugar | 521 momentos no arquivo | 521 acontecimentos sísmicos no Arquivo | Na busca, como pedido. Na linha de cima do painel, fica "Arquivo · País · 868 acontecimentos sísmicos", sem repetir "no Arquivo" |

Valem as variações dinâmicas: "1 acontecimento sísmico", "Nenhum acontecimento sísmico a até 300 km", o ano escolhido ("Os maiores terremotos de 2011, com magnitude 7 ou mais.") e a magnitude escolhida.

![Japão no desktop](capturas-textos/comparar/desktop-japao.jpg)

**"Sobre os dados"** fecha as notas metodológicas numa linha discreta, no pé do painel do Arquivo, e abre com um toque. O espaço ganho foi para a lista. No Japão, em 1440 × 900, os maiores desde 1900 mostravam um item e meio, e agora mostram dois inteiros, além dos três recentes.

![Sobre os dados aberto](capturas-textos/depois/desktop-japao-dados.jpg)

## 3. A faixa de luz

**Veredito:** a frase sugerida, "As cores indicam os períodos de dia e noite no centro da região visualizada", é quase precisa, mas erra em dois pontos.

- **Não é uma região, é um ponto.** A faixa calcula a altura do Sol num ponto só, o centro da câmera, e muda quando o globo gira.
- **As cores seguem a linha do tempo.** Cada posição da faixa é uma hora, das últimas 24 horas até 3 horas à frente. A rampa também tem o crepúsculo, além do dia e da noite.

A frase proposta, "A cor da faixa mostra o dia e a noite, hora a hora, no centro do que você vê", cobre os dois pontos.

Foi conferido em `vigilia/ui/LightAxis.tsx` (amostras de `sunElevationAt` no lugar) e em `Vigilia.tsx` (o lugar em Agora é o centro da câmera).

## 4. Revisão geral

| Onde | Antes | Depois | Por quê |
|---|---|---|---|
| Tipo de momento (cartão, listas, Prancha, imagem de compartilhamento) | Notável · Sequência · Enxame | Terremoto notável · Terremoto e réplicas · Enxame sísmico | **Notável** era um adjetivo sem substantivo. **Sequência** não dizia de quê. **Terremoto e réplicas** é mais preciso que "sequência de réplicas": a magnitude ao lado é a do principal |
| Coluna "Neste dia" | Neste dia · 1972 · magnitude 8,0 | Neste dia em 1972 · magnitude 8,0 | Lê-se como frase |
| Título do Arquivo | Os maiores desde 1900, de magnitude 7 ou mais | Os maiores terremotos desde 1900, com magnitude 7 ou mais | O mesmo padrão da dica pedida |
| Título de um ano | Os maiores de 2011 | Os maiores terremotos de 2011 | Idem |
| Dica do Arquivo | Toque no globo para ver um lugar. Toque no eixo para ver um ano. | Selecione um ponto do globo ou um ano na linha do tempo para explorar o Arquivo. | "Selecione" e "linha do tempo", como pedido |
| Dica de um ponto tocado | Toque em outro ponto do globo para mudar o lugar. | Selecione outro ponto do globo para mudar o lugar. | Idem |
| Dica de "Neste dia" | (a mesma do Arquivo) | Terremotos de magnitude 7 ou mais que aconteceram num 2 de dezembro, de 1900 até hoje. | "Neste dia" não dizia que junta todos os anos |
| Filtros de magnitude | 6,5+ 7+ 7,5+ 8+ | **Magnitude** 6,5+ 7+ 7,5+ 8+ | Os botões não diziam o que filtram |
| Seções da lista de um lugar | Recentes, ao vivo · Desde 1900 | Recentes · Os maiores desde 1900 | Menos telegráfico. Cada item recente já diz "há 14 dias" |
| Lista vazia | Nenhum momento com esses filtros. | Nenhum terremoto do Arquivo com esses filtros. | Diz o que falta |
| Nota de um mar | Entram os momentos com epicentro… pelo Natural Earth. | Entram os terremotos com epicentro… segundo o Natural Earth. | Idem |
| Prancha, "Antes, nesta área" | Os maiores do Arquivo num raio de 300 km. | Os maiores terremotos do Arquivo num raio de 300 km. | Idem |
| Legenda do eixo num momento | Luz no epicentro · seu horário | O dia e a noite no epicentro, hora a hora | **A troca:** "Luz" era vaga. **O que saiu:** o fuso, que a bandeira do cursor já mostra |
| Legenda do eixo no replay | Reconstituição em capítulos · a cor é a luz no epicentro | Reconstituição em capítulos · *A cor da faixa mostra o dia e a noite no epicentro.* | Idem |
| Cartão sem momento | 201 tremores registrados nas últimas 24 horas | 201 terremotos registrados nas últimas 24 horas | "Terremotos" em toda a interface, como nas legendas pedidas |
| Carregando | Buscando os momentos · Os tremores chegam em instantes. | Buscando os terremotos recentes · Os terremotos chegam em instantes. | Idem |
| Sem dados | O motor não está respondendo · Sem o motor, o globo… | Os dados não estão chegando · Sem os dados, o globo… | "Motor" é palavra interna |
| Fontes atrasadas | O motor ainda não buscou nenhum registro. A última busca bem-sucedida foi há 2 h. | Ainda não chegou nenhum registro das fontes. Os últimos registros chegaram há 2 h. | Idem |
| Avisos | O motor não respondeu, então o momento não pôde ser aberto. · …juntado a outro ou não existir mais. · …O motor não respondeu. | Os dados não chegaram, e este momento não pôde ser aberto. Tente de novo em instantes. · …reunido a outro ou retirado. · …Tente de novo em instantes. | Idem, e o aviso diz o que fazer |
| Botão de volta | Voltar ao arquivo · No arquivo · voltar para agora | Voltar ao Arquivo · No Arquivo · voltar para agora | "Arquivo" com maiúscula, como nome do lugar |
| Imagem de compartilhamento | Tremores observados pelo USGS | Terremotos observados pelo USGS | Idem |
| Leitores de tela | Eixo do tempo · Ano · Momentos · globo "com os tremores" | Linha do tempo · Linha do tempo do Arquivo, por ano · Atividade sísmica recente · "com os terremotos" | Idem |

**O conceito de Momento:**
- **Fica onde o contexto já explica:** nos botões "Ver o momento" e "Página do momento", sempre ao lado do título, e nos numerais I, II e III, que ligam a coluna ao globo e ao eixo.
- **Sai onde aparecia sozinho:** no título da coluna e nas contagens, onde a palavra não dizia de quê.

## 5. Ajustes de distribuição

Os textos novos não cabiam em alguns lugares, então a forma mudou nesses pontos. Não houve redesenho.

- **Legenda dos eixos:**
  - **A forma:** o rótulo continua em maiúsculas. A explicação vem depois, em Newsreader itálico de 14 px, a mesma letra das dicas do Arquivo.
  - **O motivo:** uma frase longa toda em maiúsculas espaçadas fica difícil de ler. É a divisão do sistema entre rótulo e texto de apoio.
  - **No celular,** as legendas continuam escondidas, como antes.
- **Coluna de Agora:**
  - **A linha de cima** ficou em duas linhas fixas: o tipo, e depois a magnitude e a hora. Antes, "Terremoto notável · magnitude 4,8" quebrava entre "magnitude" e "4,8".
  - **O custo:** cerca de 16 px por item. Em 1280 × 720, o "Neste dia" desce para a área que rola.
- **Lista do Arquivo:**
  - **No desktop,** a linha de cima cabe numa linha.
  - **No celular,** quebra só entre o tipo e os dados. Antes quebrava no meio da data ("22 / mai 1960").
- **Busca:**
  - **A lista** ficou com 400 px no desktop, contra 360 antes.
  - **As linhas** se equilibram ao quebrar. Cidades sem registro ainda ocupam duas linhas: "Nenhum acontecimento sísmico a até 300 km" é longo.
- **Cabeçalho no celular:**
  - **O que mudou:** "Buscar" desceu para baixo de "Terremotos", e a fileira I, II, III desceu 16 px.
  - **O botão de volta:** perdeu o prefixo "No Arquivo", que o cartão já mostra na linha de cima.
  - **O motivo:** "No Arquivo · voltar para agora" cobria "Buscar" em telas de até 360 px, o que já acontecia antes desta mudança. Com a categoria, passaria a cobrir também em 390 px.

![Arquivo no celular](capturas-textos/comparar/celular-arquivo.jpg)

![Busca no desktop](capturas-textos/comparar/desktop-busca.jpg)

![Um momento no celular](capturas-textos/comparar/celular-momento.jpg)

## 6. Verificação

- **`pnpm typecheck`** passa sem erros.
- **`pnpm test`:** os 208 testes passam (60 do núcleo, 92 do domínio, 48 do motor e 8 do site).
- **Sonda de 10 s** no build de produção, no Chrome sem janela, em 1440 × 900:
  - Agora: 60 qps, p95 de 16,7 ms;
  - Arquivo: 60 qps, p95 de 16,7 ms;
  - Japão escolhido: 60 qps, p95 de 16,8 ms.
  - **Ressalva:** os números do Chrome sem janela podem diferir de uma janela visível.
- **Sobreposição no celular,** medida pelas caixas dos elementos em 320, 360, 390 e 430 px: a categoria, "Buscar", o botão de volta e a fileira de numerais não se tocam. Em 320 px, o botão de volta fica a 2 px da categoria.
- **Imagem de compartilhamento:** "Terremoto e réplicas · 30 nov 2026" cabe na linha de cima.

## 7. Decidido e em aberto

1. **Os nomes dos tipos: decidido.**
   - **Ficaram os completos,** "Terremoto notável" e "Terremoto e réplicas".
   - **O custo aceito:** a coluna em duas linhas e a linha de cima do cartão quebrada no celular.
   - **A alternativa compacta,** que não entrou, mantinha "Notável" e trocava só "Sequência" por "Com réplicas".
2. **Em aberto: "Sobre os dados" fechado.** A limitação antes de 1973 fica a um toque de distância. A faixa mais escura antes de 1973, no eixo dos anos, continua sem explicação visível.
3. **Em aberto: o que ficou como estava,** por ser vocabulário da identidade:
   - "Reconstituir", "Ler a prancha" e "Ver o momento";
   - a sonda do cursor, "13:32 pelo Sol".

   "Ler a prancha" é o menos claro para quem chega pela primeira vez.

## Fora do escopo

- **Os textos gerados pelo domínio** (títulos, aberturas e parágrafos) continuam com "tremor" para os menores, como em "Um tremor perto de Minamata". Mudar isso mexe na descrição, não na interface.
- **As páginas internas** `/momentos` e `/fichas`.

## Arquivos

- **Textos:**
  - `apps/web/src/identity/words.ts`
  - `apps/web/src/vigilia/Vigilia.tsx`
  - `apps/web/src/vigilia/ui/Chrome.tsx`
  - `apps/web/src/vigilia/ui/Panels.tsx`
  - `apps/web/src/vigilia/ui/LightAxis.tsx`
  - `apps/web/src/vigilia/ui/DecadeAxis.tsx`
  - `apps/web/src/vigilia/ui/PlaceSearch.tsx`
  - `apps/web/src/app/imagem/[id]/route.tsx`
- **Estilo:** `apps/web/src/vigilia/vigilia.css`
