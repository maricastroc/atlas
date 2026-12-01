# Legibilidade, letras pequenas e Arquivo

**Aprovada e consolidada em 01/12/2026 (D45).**
- **Texto sobre regiões claras:** A, halo nas letras. O véu continua como estava, para preservar a superfície do planeta.
- **Letras pequenas:** A, piso de 12 px.
- **Coluna do Arquivo:** B, 560 px e sem o filtro de tipo.
- **Marcas do Arquivo:** A, tamanho e brilho pela magnitude. B foi recusada: o diâmetro como comprimento da ruptura aumenta a sobreposição e pode ser lido como área afetada. Pode voltar na visualização de um terremoto só, com contexto.
- **Marca de base no celular:** B, nome sempre visível no celular.
- **Arif Wala:** correção aprovada.

**O que mudou em relação à proposta.** A aprovação pediu que os menores continuassem visíveis, inclusive sobre regiões iluminadas, e que os maiores se destacassem sem cobrir os demais. Por isso A ganhou três ajustes:
- **Tamanho:** o raio mínimo sobe de 1,5 para 2,2 px. O raio vai de 2,2 px (6,5) a 18 px (9,5).
- **Linha:** começa em 45% de opacidade, em vez de 24%. O preenchimento vai de 3% a 14%.
- **Ordem e contorno:** os maiores são desenhados primeiro, por baixo dos menores, e cada anel leva um contorno escuro de 3 px, o mesmo princípio do halo das letras.

A consolidação também achou e corrigiu um defeito: as marcas gravavam profundidade e escondiam pedaços umas das outras, e os anéis apareciam cortados. Sem a gravação, ficam inteiros. A reconstituição tem o mesmo tipo de camada, então essa passa a ser a próxima hipótese para os anéis quebrados da onda.

**Medido depois da consolidação.**
- **Contraste**, nas mesmas três cenas de dia sobre deserto, pelo mesmo método, com o pior valor de cada grupo:

| Texto | Antes | Depois |
|---|---|---|
| Título | 4,4 | 11,0 |
| Abertura | 2,8 | 6,3 |
| Linha de cima | 4,2 | 5,8 |
| Números | 4,7 | 10,2 |
| Legenda dos números | 2,7 | 5,7 |
| Legendas pequenas | 3,8 | 6,5 |
| Ações | 4,6 | 7,2 |
| Hora | 6,1 | 7,8 |

- **Letras:** nenhum texto abaixo de 12 px em Agora, no momento, no Arquivo, na Prancha e no celular. O título continua em duas linhas e o cartão cabe em 1280 × 720.
- **Uma regressão corrigida:** com 12 px, os treze anos do eixo das décadas se encostavam numa tela de 390 px. No celular, eles passaram a aparecer de 20 em 20 ([captura](capturas-onda-3/usabilidade/depois-decadas-celular.jpg)).
- **Safari**, sonda de 10 s: Agora a 59,8 quadros por segundo (p95 de 17 ms) e Arquivo a 58,6 (p95 de 17 ms). O quadro mais longo do Arquivo, 225 ms, é o da abertura, como antes (189 ms no R12).
- **Arif Wala:** o tremor de 2013 no Paquistão passa a ser "Um grande terremoto e suas réplicas a 146 km de Khuzdar", com o número de distância "até Washuk". A lista de revisão dos 30 dias não muda.

![Texto sobre deserto, antes e depois](capturas-onda-3/usabilidade/antes-depois-1-legibilidade.jpg)

![Letras, antes e depois](capturas-onda-3/usabilidade/antes-depois-2-tipografia.jpg)

![Celular, antes e depois](capturas-onda-3/usabilidade/antes-depois-3-celular.jpg)

![Arquivo, antes e depois](capturas-onda-3/usabilidade/antes-depois-4-arquivo.jpg)

![Marcas do Arquivo ampliadas](capturas-onda-3/usabilidade/antes-depois-5-marcas-detalhe.jpg)

O texto abaixo é a proposta como foi apresentada.

---

01/12/2026. Onda 3, a rodada de usabilidade pedida na aprovação do R12. São cinco pontos:
- texto sobre o globo em regiões claras;
- letras secundárias pequenas demais;
- coluna do Arquivo estreita e densa;
- marcas do Arquivo sem hierarquia;
- a marca de base no celular.

O método é o mesmo do R12:
- **Onde.** As alternativas rodam no motor real.
- **Chaves temporárias.** As marcas usam `?variante=marcas-a` e `?variante=marcas-b`. O resto é estilo injetado pelo script de captura.
- **Capturas.** Feitas pelo Chrome do projeto, em 1440 × 900 e em 390 × 844 no celular.

Nada disso está consolidado.

## Resumo

| Ponto | O que a medição mostrou | Recomendação |
|---|---|---|
| Texto sobre regiões claras | De dia, sobre deserto, a abertura cai para 2,8:1 e a legenda dos números para 2,7:1 | **A:** halo nas letras |
| Letras pequenas | No momento, 23 textos abaixo de 12 px. No celular, o eixo tem 9,5 px | **A:** piso de 12 px |
| Coluna do Arquivo | 420 px, três fileiras de botões, só quatro itens inteiros | **B:** 560 px, sem o filtro de tipo |
| Marcas do Arquivo | Anéis iguais, com raio de 3 a 9 px | **B:** o tamanho da falha que se rompeu |
| Marca de base no celular | O traço não se explica, e não há cursor | **B:** nome da base visível no celular |

## 1. Texto sobre regiões claras

**O que vê quem chega.** Na maior parte das cenas, o cartão fica sobre o oceano ou sobre a noite, e lê bem. O problema aparece de dia sobre terra clara: deserto, neve, nuvem. O pior caso é um tremor no Irã ou no Paquistão perto do meio-dia, com o planalto iraniano atrás do cartão.

**Como medi.**
1. Cada texto foi capturado duas vezes: com a letra e com a letra transparente.
2. A diferença entre as duas capturas dá os pixels da letra.
3. Sob esses pixels, tomei o fundo mais claro (percentil 90).
4. Calculei o contraste entre esse fundo e a cor do texto, pela fórmula da WCAG. O mínimo recomendado é 4,5:1 para texto comum e 3:1 para texto grande.

Foram três cenas de dia sobre deserto: Dasht-e Bayaz (1968), Saravan (2013) e Awaran (2013). A tabela mostra o pior valor de cada grupo nas três.

| Texto | Hoje | A: halo | B: véu | A + B |
|---|---|---|---|---|
| Título | 4,4 | 12,5 | 9,5 | 15,4 |
| Abertura | **2,8** | 5,9 | 5,3 | 8,3 |
| Linha de cima | 4,2 | 7,2 | 6,3 | 8,8 |
| Números | 4,7 | 8,1 | 10,1 | 14,0 |
| Legenda dos números | **2,7** | 5,4 | 5,1 | 7,6 |
| Hora | 6,1 | 8,3 | 7,3 | 9,2 |

As legendas pequenas do eixo ficam em 4,1:1 em todas as variantes. Elas ficam sobre o fundo escuro de baixo, e o problema delas é a cor apagada de propósito, que o ponto 2 resolve.

Nas cenas de noite e de oceano (Agora, Tōhoku, Los Angeles e o Arquivo), título, abertura e números já passam de 6,5:1.

![Legibilidade no pior caso](capturas-onda-3/usabilidade/comparar-1-legibilidade-deserto.jpg)

![Detalhe da abertura e das legendas](capturas-onda-3/usabilidade/comparar-1b-legibilidade-detalhe.jpg)

| Alternativa | O que muda |
|---|---|
| A: halo | Uma sombra escura e difusa em volta de cada letra. Sobre fundo escuro, ela não aparece |
| B: véu | O escurecimento que já existe à esquerda fica mais forte e mais largo: de 78% para 88% na borda, chegando a 62% da largura da tela |
| A + B | As duas juntas |

**Recomendação: A.**
- O halo é a convenção dos mapas para pôr nome sobre imagem. Só aparece onde o fundo é claro, e não escurece a fotografia.
- Vale para qualquer texto sobre o globo: o cartão, a lista à direita em Agora, a hora, as etiquetas no globo e o celular.
- B escurece um terço do planeta e só ajuda o lado do cartão.
- A + B dá o maior contraste, mas o globo perde luz à esquerda sem necessidade, já que A sozinho passa de 4,5:1 em todos os grupos.

A Prancha fica de fora, porque tem fundo próprio. A sombra é pintada uma vez, sem animação. Mesmo assim, a sonda do Safari roda depois de consolidar.

## 2. Letras pequenas

**O que vê quem chega.** Os rótulos usam a Archivo Narrow, estreita, em maiúsculas espaçadas. Em 10,5 px, a maiúscula tem uns 7,5 px de altura. A legenda dos números ("de profundidade", "até Manhattan Beach") tem 13,5 px, mas, por ser estreita, parece menor.

| Onde | Textos abaixo de 12 px hoje |
|---|---|
| Momento, 1440 | 23 (12 em 10,5 px, 10 em 11,5 px, 1 em 11 px) |
| Agora, 1440 | 20 |
| Arquivo, 1440 | 37 |
| Celular | As horas do eixo em 9,5 px |

As alternativas são dois pisos:

| Elemento | Hoje | A: piso de 12 px | B: piso de 13 px |
|---|---|---|---|
| Legendas, horas do eixo, tipo na lista, etiquetas | 10,5 | 12 | 13 |
| Botões de filtro | 11 | 12 | 13 |
| Linha de cima, estado da hora | 11,5 | 12,5 | 13,5 |
| Ações, hora UTC, legenda das bases | 12 | 13 | 14 |
| Legenda dos números | 13,5 | 15 | 16 |
| Nota do Arquivo | 12,5 | 13,5 | 14 |
| Horas do eixo no celular | 9,5 | 12 | 13 |
| Cor das legendas apagadas | 46% | 62% | 66% |

![Momento](capturas-onda-3/usabilidade/comparar-2-tipografia-momento.jpg)

![Agora](capturas-onda-3/usabilidade/comparar-3-tipografia-agora.jpg)

![Celular](capturas-onda-3/usabilidade/comparar-4-tipografia-celular.jpg)

**Recomendação: A.** As legendas passam a ler sem esforço, e a escala continua clara: título de 47 px, números de 30 px, legendas de 12 a 15 px.

B pesa nas maiúsculas espaçadas. No celular, a hora UTC encosta no nome ATLAS.

## 3. Coluna do Arquivo

**O que vê quem chega.** A coluna tem 420 px, com:
- três fileiras de botões: o modo, a magnitude e o tipo;
- uma dica;
- uma lista em que os títulos longos quebram em duas linhas;
- a nota do catálogo e a ação de voltar.

Cabem quatro itens inteiros. Entre a coluna e o globo sobram uns 170 px vazios.

![Coluna do Arquivo](capturas-onda-3/usabilidade/comparar-5-arquivo-coluna.jpg)

| Alternativa | O que muda | Itens inteiros |
|---|---|---|
| Hoje | 420 px, três fileiras | 4 |
| A: mais larga | 560 px no máximo (40% da tela). Magnitude e tipo numa fileira só, mais ar entre os itens | 5 |
| B: mais larga, sem o filtro de tipo | A, sem os botões "Todos", "Notáveis" e "Sequências" | 5 |

**Recomendação: B.**
- **Mais espaço.** Os títulos cabem numa linha, entra um item a mais e sobram duas fileiras de botões.
- **Um filtro a menos.** A diferença entre momento notável e sequência é um detalhe do método. Quem chega não sabe o que esperar do filtro.
- **Nada se perde.** Cada item já diz o seu tipo.
- **Um efeito escondido a menos.** O filtro também esvazia o globo e o eixo sem aviso.

Se as sequências ganharem um motivo próprio para serem vistas juntas, o filtro volta.

Ao consolidar, o espaço reservado para a coluna no enquadramento do globo acompanha a nova largura, conferida em 1280 e em 1024. No celular, a coluna já é um painel embaixo e só perde o filtro.

## 4. Marcas do Arquivo

**O que vê quem chega.** Centenas de anéis iguais. Entre um tremor de 7,0 e um de 9,1, a diferença é de 6 px de raio. As cadeias do Pacífico viram uma textura, e nada aponta os maiores.

![Marcas do Arquivo](capturas-onda-3/usabilidade/comparar-6-arquivo-marcas.jpg)

![Detalhe: Japão e Kamchatka](capturas-onda-3/usabilidade/comparar-7-arquivo-marcas-detalhe.jpg)

**A: tamanho e brilho pela magnitude.**
- O raio vai de 2,6 px (7,0) a 7,4 px (8,0), 14 px (9,0) e 18 px (9,5).
- A linha vai de 24% a 100% de opacidade.
- Os maiores ficam maiores e mais claros, sem dizer nada além da magnitude.

**B: o tamanho da falha que se rompeu.**
- **O que o círculo mede.** O diâmetro é o comprimento aproximado da ruptura, calculado pela magnitude com a relação de Wells e Coppersmith (1994): log₁₀ L = −2,44 + 0,59 M, com L em km. Um 7,0 rompe uns 50 km; um 8,0, uns 190 km; um 9,0, uns 740 km.
- **Escala.** O círculo é desenhado em metros sobre o globo, então mantém a escala real quando se aproxima. Tem um mínimo de 1,5 px, para os menores não sumirem.
- **Brilho.** O mesmo de A, com preenchimento mais leve, para as luzes das cidades aparecerem por dentro.

**Limites de B.**
- **Erro de até duas vezes nos maiores.** A relação é empírica, feita sobretudo com tremores na crosta. Nos maiores tremores de subducção, ela erra por até duas vezes:
  - Tōhoku (2011): 850 km pela fórmula, contra uns 500 km observados.
  - Sumatra-Andamã (2004): 850 km pela fórmula, contra uns 1.300 km observados.
- **Posição.** O círculo fica centrado no epicentro, mas a ruptura costuma se estender para um lado só.
- **Legenda.** Por isso o tamanho é uma reconstrução aproximada (D16) e precisa de uma linha com a marca tracejada: "O tamanho de cada círculo é o comprimento aproximado da falha que se rompeu."

![B com a linha de legenda e a coluna B](capturas-onda-3/usabilidade/arquivo-pacifico-marcas-b2-coluna-b-legenda.jpg)

**Recomendação: B.**
- **Hierarquia.** É a mais clara das três: Chile 1960, Alasca 1964, Sumatra, Tōhoku e Kamchatka saltam à vista.
- **Motivo físico.** Tem o motivo físico que o sistema de identidade pede.
- **Explicação.** Explica algo do fenômeno: um tremor de 9 rompe uma falha do tamanho de um país.
- **Custo.** Uma linha de legenda.

Se você preferir não ter legenda nova, A dá uma hierarquia mais modesta sem afirmar nada além da magnitude.

**Um problema que pertence ao R13.** O Arquivo abre na longitude em que Agora estava. Às 17 h UTC, isso é a África e a Europa, onde há poucos tremores grandes e nenhum dos itens da lista. Com B, o globo de abertura parece quase vazio. A proposta do R13 vai virar o globo para a lista ao abrir.

![O Arquivo como abre hoje](capturas-onda-3/usabilidade/comparar-8-arquivo-abertura.jpg)

## 5. Marca de base no celular

**O que vê quem chega.** No celular, o cartão mostra só o primeiro número, a magnitude. Então só uma marca aparece, e não há cursor para revelar o nome.

O nome ao passar o cursor, aprovado no R12, ainda não foi implementado no computador. Entra junto com esta mudança.

![Marca de base no celular](capturas-onda-3/usabilidade/comparar-9-base-celular.jpg)

| Alternativa | Celular | Computador |
|---|---|---|
| A: ao tocar | Tocar no número mostra "· observado" ao lado da legenda | Cursor ou foco do teclado mostram o mesmo |
| B: sempre visível no celular | "magnitude · observado", sempre | Cursor ou foco do teclado |

**Recomendação: B.** Ninguém toca num traço de 16 px sem saber que ele responde. No celular, a marca é uma só, então o custo é uma palavra. A explicação completa das três marcas continua na Prancha, em "De onde vem cada coisa".

## Achados de passagem

1. **Cidade de referência errada.** O tremor de 2013 no Paquistão aparece como "a 105 km de Arif Wala", mas Arifwala fica no Punjab, a uns 800 km.
   - **Causa:** o GeoNames tem duas entradas. A 1184370, Arifwala, está no lugar certo. A 11250625, "Arif Wala", tem 157 mil habitantes e coordenadas no Baluchistão, onde não há cidade desse tamanho. É uma duplicata fora do lugar.
   - **Correção:** excluir a entrada 11250625 em `scripts/context-data.ts`, com o motivo, e refazer as cidades e o Arquivo.
   - **Alcance:** procurei outros casos, com o mesmo nome no mesmo país a mais de 300 km. Só apareceram homônimos legítimos, como Cascavel e Palmas. A correção é pontual e não muda nada visual, então entra junto com a consolidação.
2. **Imagem borrada de perto.** No momento de Dasht-e Bayaz (1968), a câmera chega mais perto do que a resolução da imagem aguenta, e o relevo fica borrado. Fica anotado para a rodada do celular e da primeira impressão (R14 e R17).

## Para você decidir

1. **Texto sobre regiões claras:** A, halo, recomendada; B, véu; ou A + B.
2. **Letras pequenas:** A, piso de 12 px, recomendada; ou B, piso de 13 px.
3. **Coluna do Arquivo:** B, 560 px sem o filtro de tipo, recomendada; ou A, 560 px com o filtro.
4. **Marcas do Arquivo:** B, tamanho da falha com uma linha de legenda, recomendada; ou A, tamanho e brilho pela magnitude.
5. **Marca de base no celular:** B, nome sempre visível no celular, recomendada; ou A, ao tocar.

Depois da sua escolha, a chave `variante` sai do código. As alternativas escolhidas entram como comportamento normal, com capturas antes e depois e a sonda do Safari.
