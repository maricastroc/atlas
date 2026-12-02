# Busca geográfica

02/12/2026. **Aprovada com as quatro recomendações e consolidada no mesmo dia (D62):**
- o contorno do país no globo;
- os momentos sem país no país de costa mais próxima, a até 300 km;
- o Mar do Caribe com a grafia brasileira;
- até 3 recentes antes dos maiores desde 1900.

As capturas são do Chrome sem janela e estão em [capturas-busca](capturas-busca/). As comparações das seções 4 e 5 são do protótipo, com as duas formas lado a lado. Para ver ao vivo: http://localhost:3001/, em "Buscar um lugar". O que mudou na consolidação está na seção 10.

A avaliação veio na seção 7 de [../etapa-5.md](../etapa-5.md) e foi aprovada na D52: países, mares e cidades, sem fonte nova e sem serviço novo.

## Resumo

| | O que a busca faz |
|---|---|
| **Onde fica** | No cabeçalho, ao lado da marca: "Buscar um lugar". No celular, "Buscar", logo abaixo de "Atlas" |
| **O que acha** | 239 países, 182 mares e oceanos e 31.803 cidades, com o número de momentos de cada um no Arquivo |
| **Ao escolher um lugar** | A câmera enquadra o lugar, e o Arquivo mostra só os momentos dele: no globo, no eixo dos anos e na lista |
| **A lista** | Primeiro até 3 momentos recentes, do ao vivo. Depois, os maiores desde 1900 |
| **Combina com** | A magnitude mínima e um ano tocado no eixo, como "Japão em 2011" |
| **Para sair** | "Todos os lugares" volta ao Arquivo inteiro |

![Digitar, escolher o Japão e tocar em 2011](capturas-busca/tira-japao.jpg)

## 1. O campo

- **Fechado,** é uma palavra no cabeçalho, no mesmo tom de "o planeta agora".
- **Aberto,** vira uma linha de texto com o cursor. A partir de duas letras, aparecem até 8 lugares:
  - países e mares primeiro;
  - depois as cidades, das mais populosas para as menores.
- **Cada lugar mostra:**
  - o nome;
  - o tipo: país, mar, golfo, baía, oceano ou cidade;
  - quantos momentos tem no Arquivo. Para cidades, quantos há a até 300 km.
- **A busca ignora acentos e maiúsculas** e acha o começo de qualquer palavra: "jap" acha Japão e Mar do Japão.
- **Teclado:** setas para escolher, Enter para abrir, Esc para fechar.
- **Sem resultado,** a lista diz "Nenhum país, mar ou cidade com esse nome."
- **De qualquer tela:** escolher um lugar no Agora ou num momento leva ao Arquivo já filtrado.

![Celular: o campo, as sugestões e o Chile](capturas-busca/tira-celular.jpg)

**No celular,** "Buscar" fica abaixo da marca, e a fila de momentos do Agora desceu 32 px para dar lugar a ele. Aberto, o campo ocupa a largura do cabeçalho.

## 2. Um país

**Ao escolher o Japão:**
- **A câmera** enquadra o país na área livre ao lado do painel. No celular, acima dele.
- **O painel** mostra:
  - a linha de cima: "Arquivo · País · 868 momentos no Arquivo";
  - o título "Japão";
  - "Desde 1900" e, depois de tocar no eixo, o ano escolhido;
  - a magnitude mínima, como antes.
- **O globo e o eixo dos anos** só mostram os momentos do Japão.
- **A lista** traz os 3 recentes do ao vivo e, abaixo, os maiores desde 1900.
- **A nota da base**, com o traço de calculado: "O país de cada momento é o da cidade de referência, o mesmo da linha de cima. Momentos sem país entram no país mais próximo, a até 300 km da costa."

**Os enquadramentos testados:**
- **Japão:** só o arquipélago.
- **Chile:** de ponta a ponta, do Peru à Terra do Fogo.
- **Estados Unidos:** do Alasca à Flórida. O enquadramento considera só as partes com pelo menos 20% da área da maior. O Havaí aparece na borda, mas não conta.

![Chile](capturas-busca/7-chile.jpg)

## 3. Mares e cidades

- **Um mar** reúne os momentos com epicentro dentro dos limites dele, pelo Natural Earth. O Mar das Filipinas tem 537. Inclui o terremoto de 1946 ao largo de Osaka, porque o Natural Earth estende esse mar até o sul do Japão.
- **Uma cidade** usa o raio de 300 km de sempre, agora pelo nome. O título fica "Num raio de 300 km de Kobe", e a cidade ganha a mesma marca de quando se toca no globo.

![Mar das Filipinas](capturas-busca/5-mar-das-filipinas.jpg)

![Kobe](capturas-busca/6-kobe.jpg)

## 4. Decisão: o contorno do país no globo

A D52 diz que o contorno só enquadra a câmera. O protótipo mostra as duas formas.

| | A. Sem contorno (D52) | B. Com contorno fino (recomendada) |
|---|---|---|
| O que se vê | Só os momentos do país | Os momentos e a linha da fronteira, fina e clara |
| À noite | O país só aparece pelas luzes das cidades | O país aparece inteiro, como no Japão |
| Tremores no mar | Não se vê que estão fora do país | Fica claro que estão fora da linha e mesmo assim entram, como diz a nota |

![Japão à noite, sem e com o contorno](capturas-busca/comparar-contorno-japao.jpg)

- **O motivo do efeito:** mostrar o lugar escolhido, o que importa quando o país está no escuro.
- **O desenho:** a linha usa a cor das marcas do Arquivo e é desenhada por cima da noite, como as órbitas. Uma primeira versão ficava por baixo da noite e sumia no Japão; está corrigida.
- **Os mares não ganham contorno:** os limites deles no Natural Earth são retas em mar aberto, sem sentido físico.

![Chile, sem e com o contorno](capturas-busca/comparar-contorno-chile.jpg)

## 5. Dado novo: os momentos sem país

A D52 decidiu que um país reúne os momentos que o Atlas já atribui a ele. Medi o que isso deixa de fora.

**Os números:**
- **Com país:** 8.020 dos 10.746 momentos do Arquivo, 75%.
- **Sem país:** 2.726, porque nenhuma cidade de 15 mil habitantes ou mais fica perto o bastante.
- **Perto de algum país:** 1.503 dos sem país estão a até 300 km da costa de um país. Os outros 1.223 só aparecem buscando o mar ou o oceano.

**Quem mais perde, só com a atribuição:**

| País | Momentos a mais com a costa | De magnitude 7 ou mais | Exemplos |
|---|---|---|---|
| Estados Unidos | 285, de 236 para 521 | 47 | Ilhas Rat (8,7, 1965), Ilhas Andreanof (8,6, 1957), Ilha Unimak (8,6, 1946) |
| Rússia | 184, de 171 para 355 | 32 | Ilhas Curilas (8,5, 1963) |
| Vanuatu | 175, de 171 para 346 | 33 | |
| Fiji | 150, de 82 para 232 | 23 | |
| Ilhas Salomão | 112, de 85 para 197 | 25 | |

**A proposta (B):** o país reúne os momentos atribuídos a ele e também os momentos sem país a até 300 km da costa dele.
- **Um momento com país** continua só no país dele. Tōhoku segue no Japão.
- **Um momento sem país** entra no país de costa mais próxima, se houver um a até 300 km.
- **A nota da base diz a regra:** "Momentos sem país entram no país mais próximo, a até 300 km da costa."
- **O cartão do momento não muda.** O terremoto da Ilha Unimak continua sem país na linha de cima, porque nenhuma cidade fica perto. Ele só passa a aparecer quando se busca os Estados Unidos.

![Estados Unidos, só com a atribuição e com a costa](capturas-busca/comparar-costa-eua.jpg)

![Rússia, só com a atribuição e com a costa](capturas-busca/comparar-costa-russia.jpg)

**O que custa:**
- **Mares entre dois países:** um momento entre a Rússia e o Japão vai para a costa mais próxima, e não para os dois.
- **Tempo:** a conta leva 2,5 s na primeira busca de país depois de cada nova montagem do Arquivo. Na consolidação, ela passa a ser feita junto com a montagem.

## 6. Achado no caminho: o Mar do Caribe com grafia de Portugal

- **O problema:** os nomes em português do Natural Earth seguem Portugal em alguns mares. O caso certo é "Mar das Caraíbas", que no Brasil é "Mar do Caribe".
- **Onde aparece:** em 86 textos do Arquivo. Buscar "caribe" não acha nada.
- **A correção:** é a mesma da Gronelândia, que já virou Groenlândia, com uma linha a mais na tabela de grafias. O Arquivo é remontado em cerca de 15 s. Os momentos ao vivo não usam esse nome hoje.
- **Outros nomes a conferir:** Mar Arábico (22 textos), Mar de Andamão (28) e Mar de Alborão (4) também aparecem no Brasil. Antes de trocar, eles precisam de uma fonte brasileira, como o atlas do IBGE.

## 7. O que muda

**No motor:**
- `GET /places?q=`: a busca, com o número de momentos de cada lugar;
- `GET /places/:id`: o lugar, os momentos dele, os recentes do ao vivo e, se pedido, o contorno;
- `GET /archive/list?mode=region&place=`: a lista do lugar, com magnitude e ano.

**No site:**
- o campo no cabeçalho;
- o modo "lugar" do Arquivo, que filtra o globo, o eixo e a lista;
- o enquadramento pelo tamanho do lugar e pela área livre da tela;
- a rota `/api/motor` passa a repassar as duas leituras novas.

**Nenhuma dependência nova.** Os dados são os do contexto que o motor já carrega.

**Na consolidação:**
- testes da busca, do enquadramento e das regras de país, mar e costa;
- a conta da costa feita na montagem do Arquivo;
- a sonda de 10 s no build de produção, com um lugar escolhido;
- a ficha em [../como-funciona.md](../como-funciona.md) e a decisão.

## 8. Limites

- **Cidades:** só as de 15 mil habitantes ou mais do GeoNames. O nome em português existe só para as cerca de 50 cidades da lista conferida à mão.
- **Estados e províncias:** ficam fora, como na D52, porque pediriam dados novos.
- **O número ao lado de cada lugar** conta todos os momentos do Arquivo, de magnitude 4,5 ou mais. A lista começa em 7 ou mais, como o resto do Arquivo.
- **Os recentes** são os momentos do ao vivo dos últimos 60 dias, até 3. Com um ano escolhido, eles saem da lista.
- **O lugar não vai para o endereço da página.** Recarregar volta ao Arquivo inteiro. Pôr o lugar no link é um passo pequeno, mas amplia o escopo, e fica de fora a menos que você peça.
- **A sonda de 10 s** ainda não rodou com o protótipo. Ela roda na consolidação.

## 9. Decidido

1. **O contorno do país no globo** (recomendado), ou só o enquadramento, como na D52.
2. **Os momentos sem país:** entram no país de costa mais próxima, a até 300 km (recomendado), ou só os atribuídos, como na D52.
3. **O Mar do Caribe:** corrigir junto com a busca (recomendado), ou depois. Os outros três nomes só mudam com fonte brasileira.
4. **A lista:** até 3 recentes primeiro e depois os maiores desde 1900 (recomendado), ou só os maiores.

Aprovadas as quatro recomendações, em 02/12/2026.

## 10. Consolidação

- **O padrão:** o contorno e a costa deixaram de ser opções de teste e passaram a valer sempre.
- **A conta da costa** saiu da primeira busca e foi para a montagem do Arquivo. Cada momento grava o código do país em `archive_moment.country_code`:
  - 9.530 dos 10.746 momentos têm país, 1.510 deles pela costa;
  - a montagem passou de cerca de 15 s para 17 s;
  - com a costa, o Japão passou de 803 para 868 momentos, os Estados Unidos de 236 para 521 e a Rússia de 171 para 355.
- **Territórios:** Guadalupe, Martinica, Mayotte, Reunião e a Guiana Francesa, 15 momentos, têm país no cartão, mas o Natural Earth os desenha como parte da França. Eles entram na França.
- **O contorno** vai só com as bordas externas. O maior, o do Canadá, tem 151 KB, ou 48 KB comprimido pela rota do site. O do Japão tem cerca de 29 KB.
- **O Mar do Caribe:** os 86 textos do Arquivo foram refeitos, e buscar "caribe" acha o mar. A versão do texto passou a 12.
- **Achado no caminho, corrigido:**
  - **O problema:** a camada do rastro da Estação Espacial era reenviada ao deck.gl depois de descartada, quando a Estação sumia e voltava.
  - **O efeito:** o console mostrava um erro, e o Next acendia o aviso de erro no canto da tela de desenvolvimento.
  - **A correção:** a camada agora vai como cópia nova a cada quadro.

![Mar do Caribe pela grafia brasileira](capturas-busca/4b-sugestoes-caribe.jpg)

**Medido:**
- **Testes:** os 202 passam, com 15 novos: a busca, o enquadramento, a costa, os territórios, o contorno e o filtro do site. Tipos e lint estão limpos.
- **A lista de revisão de 30 dias** ficou igual.
- **A sonda de 10 s,** no build de produção: 60 quadros por segundo em Agora, no Arquivo e com o Japão escolhido (`?fps=lugar`).
- **O console,** buscando o Japão, os Estados Unidos e Kobe e voltando a todos os lugares, ficou sem erros, no desenvolvimento e no build de produção.
