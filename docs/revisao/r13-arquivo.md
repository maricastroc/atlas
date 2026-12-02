# O Arquivo (R13)

**Aprovada com ajustes e consolidada em 01/12/2026 (D46).**
- **Enquadramento:** B, o globo abre onde está a lista.
- **Numerais no globo e chegada em ordem:** aprovados.
- **Cursor:** só destaca. O giro automático depois de 0,4 s foi recusado, porque move a câmera sem querer enquanto alguém percorre a lista.
- **Localizar e abrir:** pedidos como ações diferentes, com equivalência no teclado e no celular.
- **Luz:** a de agora, sem mudança.
- **Filtro, lista e globo:** a aprovação pediu que o globo corresponda ao filtro. Se o resto continuar como contexto, deve ficar subordinado.

**Duas formas de cumprir os ajustes foram testadas, e a escolha foi minha.** As duas estavam dentro do que a aprovação pediu. A alternativa de cada uma ficou documentada abaixo e pode ser trocada.

**1. Localizar e abrir: selecionar, depois abrir.**
- **Clique, toque ou Enter num item** localiza: o item e o seu anel acendem, e o globo vira para ele.
- **"Ver o momento"** aparece embaixo do item e abre o momento.
- **Clicar num anel do globo** seleciona o item da lista.
- **Esc** limpa a seleção.
- **No teclado,** o foco destaca, Enter localiza e Tab leva a "Ver o momento".

A outra forma testada, um botão "Ver no globo" em cada linha, acrescentava doze botões. No celular, eles cobriam a data dos itens.

![Localizar sem abrir](capturas-onda-3/r13-final/comparar-5-localizar.jpg)

![No celular](capturas-onda-3/r13-final/comparar-6-localizar-celular.jpg)

![Teclado](capturas-onda-3/r13-final/teclado.jpg)

**2. Filtro, lista e globo: o globo mostra o que o título diz.**
- **Em "Os maiores",** são todos os tremores da magnitude escolhida.
- **Em "Neste dia",** só os daquele dia.
- **Num ano,** só os daquele ano.
- **Num lugar,** só os do raio de 300 km.

O eixo das décadas guarda todos os anos, porque é com ele que se escolhe outro ano. Os resultados ficam claros no eixo, e o resto apagado.

A outra forma testada mostrava o resto no globo como contexto apagado. Os anéis apagados quase não apareciam de dia e, quando apareciam, pediam uma explicação nova.

![Correspondência](capturas-onda-3/r13-final/comparar-7-correspondencia.jpg)

**Antes e depois.**

![A abertura](capturas-onda-3/r13-final/antes-depois-1-abertura.jpg)

![Filtros](capturas-onda-3/r13-final/antes-depois-2-filtros.jpg)

**Outros detalhes da consolidação.**
- **Movimento reduzido:** com a preferência do sistema, os voos do Arquivo são instantâneos e os numerais aparecem juntos ([captura](capturas-onda-3/r13-final/movimento-reduzido-abertura.jpg)).
- **Relógio:** voltou a dizer "Agora" durante os voos do Arquivo, porque o voo só anima o relógio quando ele não está ao vivo.
- **Foco:** "Ver o momento" tem o contorno de foco em sódio, como o eixo das décadas.
- **Celular:** o globo fica mais distante e o Pacífico inteiro cabe na metade de cima ([captura](capturas-onda-3/r13-final/celular-selecionado-i.jpg)). Os anéis grandes demais e a sobreposição com o cabeçalho ficam para o R17, como pedido.

**Medido:** Safari a 60 quadros por segundo no Arquivo e 59,9 em Agora, com p95 de 17 ms nos dois. Os 146 testes passam.

O texto abaixo é a proposta como foi apresentada.

---

01/12/2026. Onda 3, item R13 do [diagnóstico](diagnostico.md), com atenção ao enquadramento inicial, como pedido na aprovação da rodada de usabilidade.

O método é o mesmo das rodadas anteriores:
- **Onde.** As alternativas rodam no motor real.
- **Chaves temporárias.** `?variante=r13-a` e `?variante=r13-b`.
- **Capturas.** Feitas pelo Chrome do projeto, em 1440 × 900 e em 390 × 844.

Nada disso está consolidado.

## Resumo

**Recomendação: B.** O globo abre onde está a lista, com os numerais da lista desenhados no planeta. O cursor liga os dois lados: um item da lista acende o seu anel no globo, e o globo vira para ele quando está escondido.

| Ponto | Hoje | Recomendação |
|---|---|---|
| Enquadramento inicial | Onde Agora estava | **B:** onde está a lista |
| Numerais no globo | Só na lista | Os mesmos numerais no globo, como em Agora |
| Numerais próximos | Não se aplica | O mais alto da lista fica com o numeral, o outro só com o anel |
| Cursor e teclado | Nada acontece no globo | O item e o anel acendem; o globo vira se o anel estiver escondido |
| Chegada | Os anéis aparecem de uma vez | Os numerais aparecem em ordem, de I a XII |

## 1. O que vê quem chega

O Arquivo abre na longitude em que Agora estava. Às 17h50 UTC, isso dá a África e a Europa.

O título diz "Os maiores desde 1900", e os doze da lista estão no Pacífico, nos Andes e em Sumatra, nenhum à vista. Os numerais I, II, III só existem na lista. Nada no planeta responde "onde fica o número I?".

A lista e o globo contam a mesma coisa, mas não se encontram.

## 2. Enquadramento inicial

![A abertura do Arquivo](capturas-onda-3/r13/comparar-1-abertura.jpg)

| Alternativa | Onde abre | Numerais à vista |
|---|---|---|
| Hoje | Onde Agora estava | 0 de 12 |
| A: no primeiro da lista | O Chile, no tremor de 1960 | 3 de 12 (I, VI, VIII) |
| B: onde está a lista | O Pacífico Norte | 9 de 12 |

**Como B escolhe o centro.**
1. Testa centros a cada 5°.
2. Conta os itens da lista a até 60° de cada centro, com peso maior para os primeiros.
3. No empate, fica o centro mais perto do item I.

A regra vale para qualquer lista: "Neste dia", um ano escolhido no eixo ou outra magnitude. Quando a lista muda, o globo vira para ela. No modo "lugar", quando alguém toca no globo, ele não se move.

![Neste dia com B](capturas-onda-3/r13/b-neste-dia.jpg)

**Recomendação: B.**
- **O desenho.** O Anel de Fogo aparece inteiro, e é ele que faz quem chega querer olhar.
- **A relação.** A lista e o planeta se encontram na primeira imagem: nove dos doze numerais estão à vista.
- **O custo de A.** A dá uma imagem forte de um lugar só, mas deixa nove itens de fora.

**Sobre a luz.** O globo do Arquivo mostra a luz de agora. Às 17h50 UTC, o Pacífico está de noite e a América do Sul de dia, por isso B sai mais escuro que A nessas capturas. Em outro horário, a situação se inverte. Não proponho mudar a luz, porque o relógio do canto continua dizendo "agora".

## 3. A lista e o globo

**Numerais no globo.** Os mesmos de Agora: um anel fino e o numeral em itálico ao lado do tremor.

**Numerais próximos.** Quando dois numerais ficam a menos de 34 px, o mais alto da lista fica com o numeral e o outro fica só com o anel, até alguém passar o cursor. No Pacífico Norte, VII, XI e XII ficam quietos. Sem isso, IX e XII se sobrepunham nas Aleutas.

**Cursor e teclado.**
- **Acender.** Passar o cursor ou o foco do teclado num item acende o item e o seu anel em sódio. Passar o cursor num anel acende o item.
- **Virar.** Se o anel está do outro lado do planeta, o globo vira para ele depois de 0,4 s. A espera evita que o globo gire a cada item cruzado no caminho do cursor.
- **Abrir.** Clicar abre o momento, como hoje.

![O cursor liga a lista ao globo](capturas-onda-3/r13/comparar-3-cursor.jpg)

**Chegada em ordem.**
- **O que acontece.** Enquanto o globo vira, os numerais aparecem do I ao XII, com 90 ms entre um e outro.
- **Motivo.** A lista é uma classificação, e a ordem de chegada repete essa classificação no planeta.
- **Animação.** Só a opacidade muda (D15).

![A chegada](capturas-onda-3/r13/comparar-2-chegada.jpg)

## 4. Celular

**O que vê quem chega hoje.** O globo passa da tela, e os anéis ficam atrás do título e dos botões.

**Com B.** O globo fica mais distante, a 42.000 km em vez de 21.000, e o Pacífico inteiro cabe na metade de cima.

![No celular](capturas-onda-3/r13/comparar-4-celular.jpg)

**Dois problemas ficam para o R17.**
- **Anéis pesados.** Os anéis têm tamanho em pixels e, num globo pequeno, viram manchas. O tamanho deve acompanhar o tamanho do globo na tela.
- **Numeral sobre o relógio.** O numeral II encosta no "Agora" do relógio.

## 5. O resto do R13

| Problema do diagnóstico | Situação |
|---|---|
| Três fileiras de botões sem nome | Feito na D45: duas fileiras, sem o filtro de tipo |
| "Notáveis" e "Sequências" sem explicação | Feito na D45: o filtro saiu |
| Lista estreita com a barra padrão | Feito: 560 px na D45, e a barra já era fina |
| "Voltar para agora" centralizado | Já alinhado à esquerda |
| Eixo das décadas sem legenda | Feito na onda 1: legenda de uma linha e a faixa antes de 1973 explicada |
| Globo de frente para o lado errado | **Esta proposta** |

**Achado de passagem.** Durante o voo de abertura e depois de um giro pelo cursor, o relógio do canto mostra "Voltar para agora" em vez de "Agora". No Arquivo, o relógio continua ao vivo, então isso é um defeito e entra na consolidação.

## Para você decidir

1. **Enquadramento:** B, onde está a lista, recomendada; ou A, no primeiro da lista.
2. **Numerais no globo**, com a regra dos numerais próximos.
3. **Cursor e teclado** ligando a lista ao globo, com o giro para os escondidos.
4. **Chegada em ordem** dos numerais.
5. **Celular:** o globo mais distante agora; o tamanho dos anéis e o numeral sobre o relógio no R17.

Depois da sua escolha, a chave `variante` sai do código e a alternativa escolhida entra como comportamento normal, com capturas antes e depois e a sonda do Safari.
