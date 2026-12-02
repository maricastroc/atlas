# Defeitos de antes da publicação

01/12/2026. São os quatro defeitos que estavam no plano, mais a hora local no mar, achada durante a investigação. Cada um teve uma hipótese, uma medição curta e uma decisão. Os quatro estão resolvidos ou mitigados. As capturas são do Chrome sem janela (headless).

| Defeito | Causa | Situação |
|---|---|---|
| Anéis quebrados na reconstituição | Marcas que gravavam profundidade escondiam umas às outras, e o núcleo disputava profundidade com a superfície do globo | **Corrigido** |
| Emenda em 180° | As imagens da NASA têm uma faixa escura na borda direita do ladrilho que termina em 180° | **Corrigido** |
| Retângulos brancos na Prancha | Ladrilhos do tratamento de papel chegam um a um durante a transição | **Corrigido** |
| Conexão instável com o Postgres | Um processo do Postgres saiu com erro, e o banco reiniciou por 4 s; o motor não tentava de novo | **Mitigado** no motor |
| "Hora local" no mar | A tela chamava de hora local o UTC usado quando não há cidade perto | **Corrigido** |
| Coluna da direita sobre o eixo | A coluna de momentos tinha altura livre e o eixo fica preso ao pé da tela | **Corrigido** em 02/12 |

## 1. Anéis quebrados na reconstituição

**Hipótese 1.** As marcas dos tremores gravam profundidade e escondem pedaços umas das outras, como acontecia nas marcas do Arquivo (D45).

**Medição.** Três reconstituições, antes e depois de desligar a gravação de profundidade nas marcas: Tōhoku duas vezes e Los Angeles uma.
- **Antes:** numa das duas de Tōhoku, o anel principal saiu em dois arcos, e os anéis das réplicas saíram em fragmentos.
- **Depois:** os anéis ficaram inteiros nas quatro capturas de Tōhoku.

**Hipótese 2.** Também havia um defeito separado, antes e depois: o núcleo do tremor aparecia cortado por manchas de bordas irregulares, que são pedaços de ladrilho do mapa. Hipótese: as marcas ficam exatamente na altitude zero e disputam profundidade com a superfície do globo.

**Medição.** As mesmas reconstituições, com as marcas 2 km acima da superfície. Núcleo e réplicas inteiros em todas.

**Decisão.**
- **Profundidade.** As marcas não gravam mais profundidade, mas continuam testando, para o outro lado do planeta seguir escondido.
- **Altitude.** Marcas, anéis das ondas e marcas do Arquivo ficam 2 km acima da superfície (`MARK_LIFT_M`). Na escala do globo, isso não se vê.

![Anéis da reconstituição](capturas-onda-3/defeitos/comparar-aneis.jpg)

## 2. Emenda em 180°

**Hipótese 1** (do R12): a interpolação dos ladrilhos na borda. Derrubada no R12.

**Hipótese 2:** uma das camadas desenha a linha. Medição: a mesma cena (Mar de Bering, 17/08/1906, de dia), escondendo uma camada por vez.
- **Sem noite, sem relevo ou sem água:** a linha continua.
- **Sem o dia (Blue Marble):** a linha some.

**Hipótese 3:** a fresta entre os ladrilhos deixa ver o fundo do mapa. Medição: fundo pintado do azul do oceano. A linha continuou igual, então a hipótese caiu.

**Hipótese 4:** a linha está nas próprias imagens. Medição: as colunas de borda dos ladrilhos dos dois lados de 180°, do zoom 2 ao 8.

| Zoom | Colunas escuras no fim do ladrilho que termina em 180° |
|---|---|
| 2 a 4 | nenhuma |
| 5 | 1 |
| 6 | 2 |
| 7 | 4 |
| 8 | 8 |

A faixa dobra a cada zoom, então é sempre a mesma estreita faixa de longitude sem dado na imagem da NASA. O lado de −180° está limpo.

**Decisão.**
- **O conserto.** A camada do dia passa por um protocolo próprio (`gibs://`, com o `addProtocol` do MapLibre). Os ladrilhos da última coluna recebem, por cima da faixa escura, a coluna logo antes dela, mais uma coluna de margem para o borrado do JPEG.
- **O custo.** Os outros ladrilhos passam sem processamento. O conserto só cobre a coluna escura, não inventa relevo.

![Emenda em 180°](capturas-onda-3/defeitos/comparar-emenda.jpg)

## 3. Retângulos brancos na Prancha

**Medição.** A Prancha de Los Angeles no celular, quadro a quadro depois de "Ler a prancha".
- **Primeiros 3 segundos:** o globo vira uma colcha de retalhos, com quadrados brancos, bege e verdes.
- **Depois de 4 segundos:** some.
- **Depois de 15 segundos:** limpo.

**Causa.** Os ladrilhos do tratamento de papel (relevo e preenchimentos) chegam um a um enquanto as cores se misturam, e cada um aparece de uma vez.

**Decisão: esperar os ladrilhos (escolha sua), com um ajuste vindo da medição.**
- **Nova ordem.** A câmera voa até o enquadramento da Prancha. O globo espera os ladrilhos, por no máximo 1,2 s. Só então as cores se misturam, e a folha entra no mesmo compasso de antes em relação à mistura.
- **Só a espera não bastou.** Um registro de rede, contado a partir do toque em "Ler a prancha", mostrou por quê. Os 52 pedidos de ladrilhos do relevo do papel saem durante o voo, mas, sem cache, a maioria só chega entre 3 e 5 s. A espera de 1,2 s acaba antes, e os ladrilhos atrasados ainda apareciam de repente, em quadrados.
- **O ajuste.** O relevo do papel aparece em 300 ms quando chega, em vez de surgir de uma vez. Com isso, os atrasados se misturam sem formar quadrados.
- **Uma tentativa que caiu.** Esconder a base de baixa resolução durante a mistura deixou buracos escuros e foi desfeita.
- **Resultado.** Três repetições no celular e duas no computador, todas sem quadrados. Numa das do computador, a mistura começou mais tarde, sem defeito visível.

![Transição para a Prancha, antes e depois](capturas-onda-3/defeitos/comparar-prancha.jpg)

Como era antes da correção, com a mistura começando junto com o voo:

![Transição para a Prancha](capturas-onda-3/defeitos/prancha-transicao.jpg)

## 4. Conexão instável com o Postgres

**Medição.** O registro do contêiner do banco, às 18h27m36s UTC:
1. Um cliente sumiu no meio de uma consulta ("could not send data to client: Broken pipe").
2. Um processo do servidor saiu com código 2.
3. O Postgres tratou isso como falha geral, derrubou todas as conexões e se recuperou em uns 4 s.

Foi a única vez em 24 horas de contêiner no ar. O motor caiu junto porque não tentava de novo. Foi isso que causou as duas falhas das capturas do R17: o "O motor não está respondendo" e o Arquivo sem pontos.

**Decisão.**
- **Leituras repetidas.** No motor, as leituras (`select`) tentam de novo até 4 vezes, com espera de 0,5, 1 e 1,5 s, quando o erro é de conexão ou de banco em recuperação.
- **Escritas não.** As escritas e os erros de outra natureza não são repetidos.
- **Testes.** Três testes cobrem o caso.
- **O que não se sabe.** Por que o processo saiu com código 2 não ficou claro. Se voltar a acontecer, vale olhar a memória do Docker.

## 5. "Hora local" errada no mar

**O que se via.** O momento do Mar de Bering de 1906 mostrava "00:11 hora local" no relógio do canto e "Luz no epicentro · hora local" no eixo. O tremor foi às 00h11 UTC a 178° L, onde era perto do meio-dia.

**Causa.** A descrição já faz a coisa certa. Quando não há cidade de referência perto (até 500 km), ela diz que "no mar, longe de cidades, não há hora local" e dá a hora em UTC. A tela é que escrevia "hora local" para todo momento do Arquivo, mesmo quando o fuso tinha caído para UTC.

**Decisão.**
- **Sem cidade perto:** a tela segue a descrição. O relógio do canto mostra só a linha em UTC, sem a segunda linha de "hora local", e o eixo diz "Luz no epicentro · UTC".
- **Com cidade perto:** nada muda. Tōhoku continua com "14:46 hora local".

![Hora no mar](capturas-onda-3/defeitos/comparar-hora-mar.jpg)

## 6. Coluna da direita sobre o eixo, em janelas baixas

Achado por você em 02/12, depois do fechamento da onda 3.

**O que se via.** Em Agora, "Os maiores desde 1900" ficava em cima do "07:17 · agora" do eixo.

**Causa.** A coluna começa a 136 px do topo e cresce com o conteúdo. Com dois momentos e o "Neste dia", ela tem uns 470 px. O eixo fica preso ao pé da tela. Medido no Chrome sem janela:
- **Abaixo de 715 px de altura,** os dois se cruzam, como em 1366 × 680 e 1440 × 700.
- **Em 1024 × 640,** a coluna passava do fim da tela.
- **Num dia com mais momentos,** o mesmo acontecia em telas altas.

**Decisão.**
- **A coluna termina acima do eixo,** em qualquer altura.
- **Quando a lista não cabe,** ela rola e se apaga nos últimos 28 px, para mostrar que continua.
- **"Os maiores desde 1900"** fica sempre visível no pé da coluna.
- **Em telas altas, nada muda.** No celular, a coluna não aparece.

**Medido.**
- **Nenhum cruzamento** de 1024 × 600 a 1920 × 1080, nem do cartão da esquerda com o eixo.
- **Sonda de 10 s:** Agora e Arquivo a 60 quadros por segundo.

![Coluna da direita em 1440 × 700](capturas-onda-3/defeitos/coluna-janela-baixa.png)

## Medido

- **Testes:** os 152 testes passam, 19 deles no motor.
- **Quadros por segundo:** no Chrome sem janela, com o build de produção, Agora a 59,8 e Arquivo a 60.
