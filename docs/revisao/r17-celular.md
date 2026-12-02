# Celular (R17)

01/12/2026. Onda 3, item R17 do [diagnóstico](diagnostico.md), com os dois problemas apontados na aprovação do R13:
- os anéis do Arquivo grandes e brilhantes demais, formando manchas brancas;
- o globo do Arquivo encostando no cabeçalho do painel.

**Aprovado em 01/12/2026, com três ajustes já feitos.**
- **Globo do Arquivo no celular:** tinha ficado pequeno demais, com 240 px. Passou a ter uns 286 px num iPhone de 390 × 844, um meio-termo entre os 340 px de antes e os 240 px da primeira versão, sem voltar a encostar no cabeçalho. O painel ocupa 42% da altura em vez de 46%.
- **Anéis menores:** estavam apagados demais. No celular, eles ficam com no mínimo 55% do tamanho do computador, e a linha começa em 59% de opacidade em vez de 45%.
- **Barras do eixo histórico:** a captura em que elas sumiram foi uma falha de carregamento, e não um efeito das regras novas. O pedido dos pontos falhou na mesma queda da conexão com o Postgres, e o Arquivo ficou sem anéis e sem barras. Agora o pedido é repetido até três vezes.
- **Agora:** a comparação foi refeita com os dados de hoje. O coletor estava parado desde 30/11 às 13h11 UTC, então a janela de 27 horas estava vazia. Rodei a coleta uma vez antes das capturas.

**Pendências mantidas:** os anéis quebrados da reconstituição, a emenda em 180°, os retângulos brancos da Prancha e a instabilidade da conexão com o Postgres.

**Consolidado (D47).** Quase tudo aqui é correção de algo que saía da tela ou se sobrepunha, sem escolha de desenho em jogo. Por isso entrou direto, com antes e depois. A única mudança visual de peso é o tamanho do globo e dos anéis do Arquivo no celular, que responde ao que você apontou. Se quiser outro equilíbrio, é um ajuste de dois números.

As capturas vêm do Chrome do projeto em três telas:
- **390 × 844:** um iPhone comum;
- **360 × 740:** o Android pequeno mais comum;
- **844 × 390:** o celular deitado.

## O que mudou

| Problema | Onde | Correção |
|---|---|---|
| O nome ATLAS encostava no relógio | 360 px | O relógio fica em 12 px abaixo de 400 px de largura, o piso da D45 |
| A hora atual saía pela borda ("15:13 ·") | Eixo, todas as telas | O rótulo vira para o lado de dentro quando encostaria na borda |
| "AGORA" se misturava com as horas vizinhas | Eixo, celular | As horas que encostariam em "AGORA" ou na borda perdem o rótulo, e a marca continua |
| "+12 min" saía da tela | Eixo da reconstituição | A mesma regra: os minutos ficam espaçados |
| Os nomes das ondas saíam da tela ("-- OND") | Reconstituição | O nome passa para o outro lado do anel quando sairia da tela |
| "magnitude · observado" quebrava em duas linhas | 360 px | No celular, o único número do cartão ocupa a largura toda |
| O cartão perdia os números e os botões | Celular deitado | Em telas baixas, o título fica menor, a abertura sai e o cartão ganha largura e altura |
| A lista de momentos cobria a hora | Celular deitado | A fileira compacta do celular vai para a linha do cabeçalho |
| O "∗" da fileira compacta não dizia nada | Celular | O chip diz "Neste dia" |
| Globo atrás do cabeçalho do Arquivo | Arquivo, celular | O globo cabe entre o relógio e o painel |
| Anéis do Arquivo em manchas brancas | Arquivo, celular | No celular, anéis com 55% do tamanho, linha de 59% a 92% em vez de 45% a 100% e contorno de 2 px |
| Nada respeitava a área do recorte e da barra de gestos | iPhone | A interface fica dentro da área segura. O globo continua de ponta a ponta |
| Girar o aparelho deixava o globo fora do centro | Todas | Ao girar ou redimensionar, o globo volta ao enquadramento da cena |

## Antes e depois

![Agora a 360 px](capturas-onda-3/r17/antes-depois-1-agora.jpg)

![Reconstituição a 360 px](capturas-onda-3/r17/antes-depois-2-reconstituicao.jpg)

![Arquivo a 390 px](capturas-onda-3/r17/antes-depois-3-arquivo.jpg)

![Celular deitado](capturas-onda-3/r17/antes-depois-4-horizontal.jpg)

**Como o globo do Arquivo é dimensionado no celular.**
- **Espaço livre.** O painel ocupa a parte de baixo: 120 px do eixo mais 46% da altura. O globo fica no espaço entre o relógio e o painel.
- **Distância da câmera.** É calculada para o diâmetro caber nesse espaço, pelo campo de visão da câmera. Num iPhone de 390 × 844, o globo tem uns 286 px e a câmera fica a uns 50.000 km.
- **Anéis.** Diminuem na mesma proporção do globo, com o mínimo de 55% do tamanho do computador.

## Achados de passagem

1. **Motor sem conexão.** Numa das capturas, Agora mostrou "O motor não está respondendo". A conexão do motor com o Postgres caiu uma vez ("Connection terminated unexpectedly"), e a chamada `/now` daquele instante falhou. Na seguinte, tudo voltou. É um problema de robustez do motor, que cabe no R19: refazer a consulta quando a conexão do grupo cai.
2. **Prancha no celular.** O globo da Prancha mostra dois retângulos brancos perto do tremor de Los Angeles. Parece uma imagem de relevo que não carregou naquele nível de aproximação. Fica para conferir junto com a emenda em 180°, que também é um problema das camadas de imagem ([captura](capturas-onda-3/r17/depois/390-prancha.jpg)).

## Medido

- **Fora da tela:** nenhum texto fica fora da tela nas cinco cenas, em 390 e 360 px. A única exceção é a Prancha fechada, que fica fora de propósito.
- **Computador:** sem mudança. O eixo continua com todas as horas.
- **Safari, sonda de 10 s:** Agora a 60 quadros por segundo e Arquivo a 59, com p95 de 17 e 18 ms.
