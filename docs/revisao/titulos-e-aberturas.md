# Títulos e aberturas, segunda versão

**Aprovada e integrada em 01/12/2026,** com as decisões: largura A, "O terremoto do Alasca", "O terremoto de Sumatra-Andamã" e as palavras de tamanho ligadas a faixas de magnitude. A versão final das frases ficou mais natural do que nos exemplos abaixo ("Foram registradas...", "pessoas disseram ter sentido", "num raio de 300 km"). A regra em vigor está na ficha 4.10 de [como-funciona.md](../como-funciona.md).

01/12/2026. Revisão da primeira proposta com as suas orientações: tom científico, acessível e editorial; título em duas linhas; magnitude visível no cartão; nada repetido entre a linha de cima e o título; nomes consagrados só com associação verificada; abertura com a característica mais interessante. Os textos saíram de um rascunho da regra aplicado a momentos reais. Ainda não estão no produto.

## O que mudou desde a primeira versão

- **Tom.** Saíram "Quase 29 mil relatos de quem sentiu" e "O dia começava a clarear no epicentro". O título diz o fato principal com palavras simples. O número exato vai para a abertura.
- **Magnitude.** Sai de todos os títulos. Continua como o primeiro número do cartão.
- **Lugar.** A cidade fica no título, sem o país. O país vai para a linha de cima, que deixa de repetir o lugar do título.
- **Nomes consagrados.** Os quatro do Arquivo usam o nome que o USGS dá ao evento.
- **Abertura.** É a característica mais interessante que o título ainda não disse. A data e a hora local saem dela: a data já está na linha de cima, e a hora, no relógio do canto.
- **Números do cartão.** Não repetem o número da abertura.

## A regra do título

O primeiro caso que valer:

1. **Nome consagrado verificado:** "O grande terremoto de Tōhoku".
2. **Sequência:** "Um grande terremoto e suas réplicas {onde}".
3. **Forte:** "Um tremor forte {onde}".
4. **Sentido,** quando o USGS o chama de significativo e recebeu 100 relatos ou mais: "Sentido por milhares de pessoas {onde}", ou "por centenas" abaixo de mil.
5. **Raro:** "Um tremor raro {onde}".
6. **Alerta PAGER:** "Um tremor com alerta de impacto {onde}".
7. **Os outros:** "Um tremor {onde}".

O tamanho vem em palavras: "um tremor" abaixo de 6, "um tremor forte" de 6 a 6,9 e "um grande terremoto" a partir de 7.

**{onde}** é a cidade de referência da ficha 4.8, sem o país: "perto de" até 60 km; acima disso, "a N km de" em terra e "ao largo de" no mar. Longe de cidades, a região ou o mar.

## A linha de cima

"Arquivo · tipo · data · país", com "Arquivo" só no Arquivo. Quando o título já diz uma região ou um mar, a linha de cima fica sem lugar.

## A regra da abertura

A primeira que valer:

1. **Nome consagrado sem sequência:** onde ficou o epicentro, porque o nome não diz.
2. **Réplica de um terremoto anterior:** de qual, quando e a que distância.
3. **Sequência:** quantas réplicas e a maior.
4. **Raro:** o que a busca no catálogo encontrou.
5. **Sentido:** quantos relatos o USGS recebeu.
6. **Alerta PAGER:** o que é o alerta.
7. **Profundo,** a 300 km ou mais: a profundidade do foco.
8. **Placas:** só o interior da placa, as dorsais, as falhas no fundo do oceano e as subducções, os tipos que o modelo acerta (ficha 4.9).
9. **Intermediário,** de 70 a 300 km: a profundidade do foco.
10. **O lugar exato,** com distância e rumo até a cidade mais próxima.

Os números do cartão deixam de fora o que a abertura já diz. No cartão de Tōhoku, a abertura conta as réplicas, então os números ficam com a magnitude, o histórico e a distância.

## Cabe em duas linhas?

Medido no cartão real: o título de cada exemplo foi posto no lugar do título da página, com a letra e a largura do site, e contado em linhas.

| Tela | Largura do título | Letra dos títulos longos | Em duas linhas, hoje | Com a largura A |
|---|---|---|---|---|
| Celular, 375 × 812 | 335 px | menor | 22 de 22 | igual |
| 1024 × 768 | 443 px | 33,8 px | 22 de 22 | igual |
| 1280 × 800 | 532 px | 41,6 px | 22 de 22 | 22 de 22 |
| 1440 × 900 | 532 px | 46,8 px | 15 de 22 | 22 de 22 |
| 1920 × 1080 | 532 px | 50 px | 14 de 22 | 22 de 22 |

O motivo está no CSS do cartão. Ele para de crescer em 540 px a partir de 1.230 px de tela, e a letra do título continua crescendo até 1.515 px. Na mesma largura cabe menos texto em telas maiores.

- **A, recomendada:** a largura do cartão passa a ser `min(44vw, 720px)`. É a proporção que o cartão já tem até 1.230 px, levada às telas grandes: 626 px em 1440 e 712 px em 1920. O enquadramento do globo já reserva 32% da largura à esquerda para o cartão, então o tremor continua na área livre.
- **B:** a letra para de crescer junto com o cartão. Também dá 22 de 22, mas o título fica menor nas telas grandes, e ele é a peça principal da Vigília.

O título de Tōhoku de hoje, "Tremor de 9,1 e réplicas no mar, a 131 km de Sendai, Japão", ocupa três linhas em 1280.

Duas simulações na interface real, em 1440 × 900, com a largura A e o texto trocado no navegador:

- [Tōhoku](capturas-onda-3/01-cartao-tohoku-proposta.jpg), com o nome consagrado e os números sem repetir a abertura.
- [Los Angeles](capturas-onda-3/02-cartao-los-angeles-proposta.jpg), o título mais longo dos 22.

## Os 22 momentos

| Momento | Título hoje | Linha de cima proposta | Título proposto | Abertura proposta |
|---|---|---|---|---|
| 2026-11-30, 7,4 | Tremor de 7,4 e réplicas no Mar de Bering | Sequência · 30 nov 2026 | Um grande terremoto e suas réplicas no Mar de Bering | Vieram 33 réplicas de magnitude 4 ou mais, a maior de 6,0. |
| 2026-11-28, 5,0 | Tremor de magnitude 5,0 perto de Los Angeles, Estados Unidos | Notável · 28 nov 2026 · Estados Unidos | Sentido por milhares de pessoas perto de Los Angeles | O USGS recebeu 28.961 relatos de quem sentiu. |
| 2026-11-28, 6,7 | Tremor de magnitude 6,7 a 83 km de Petropavlovsk-Kamchatsky, Rússia | Notável · 28 nov 2026 · Rússia | Um tremor forte a 83 km de Petropavlovsk-Kamchatsky | É uma réplica do terremoto de 8,8 de 29 de julho de 2025, que teve o epicentro a 202 km dali. |
| 2026-11-24, 4,2 | Tremor de magnitude 4,2 perto de Anchorage, Estados Unidos | Notável · 24 nov 2026 · Estados Unidos | Sentido por centenas de pessoas perto de Anchorage | É uma réplica do terremoto de 6,0 de 27 de novembro de 2025, que teve o epicentro a 42 km dali. |
| 2026-11-22, 5,0 | Tremor de magnitude 5,0 perto de Ürümqi, China | Notável · 22 nov 2026 · China | Um tremor perto de Ürümqi | O epicentro ficou 52 km a sudeste de Ürümqi. |
| 2026-11-21, 5,9 | Tremor de magnitude 5,9 a 183 km de Golmud, China | Notável · 21 nov 2026 · China | Um tremor com alerta de impacto a 183 km de Golmud | O alerta amarelo vem do PAGER, o sistema do USGS que estima o impacto de um terremoto. |
| 2026-11-21, 6,7 | Tremor de magnitude 6,7 a 173 km de Lima, Peru | Notável · 21 nov 2026 · Peru | Um tremor forte a 173 km de Lima | O último tremor deste tamanho a até 300 km tinha sido em 2007. |
| 2026-11-21, 6,8 | Tremor de magnitude 6,8 no mar, a 106 km de Lospalos, Timor-Leste | Notável · 21 nov 2026 · Timor-Leste | Um tremor forte ao largo de Lospalos | O foco ficou a 132 km de profundidade. |
| 2026-11-18, 6,0 | Tremor de magnitude 6,0 na Dorsal Pacífico-Antártica | Notável · 18 nov 2026 | Um tremor forte na Dorsal Pacífico-Antártica | Fica numa dorsal oceânica, onde a placa do Pacífico e a placa Antártica se afastam. |
| 2026-11-18, 5,3 | Tremor de magnitude 5,3 a 65 km de Brașov, Romênia | Notável · 18 nov 2026 · Romênia | Sentido por centenas de pessoas a 65 km de Brașov | O USGS recebeu 424 relatos de quem sentiu. |
| 2026-11-20, 5,0 | Tremor de magnitude 5,0 perto de Salinas, Estados Unidos | Notável · 20 nov 2026 · Estados Unidos | Sentido por milhares de pessoas perto de Salinas | O USGS recebeu 3.780 relatos de quem sentiu. |
| 2026-11-16, 6,6 | Tremor de magnitude 6,6 no mar, a 147 km de Tual, Indonésia | Notável · 16 nov 2026 · Indonésia | Um tremor forte ao largo de Tual | É uma réplica do terremoto de 6,7 de 14 de julho de 2025, que teve o epicentro a 36 km dali. |
| 2026-11-13, 5,0 | Um tremor raro a 86 km de Mwene-Ditu, República Democrática do Congo | Notável · 13 nov 2026 · República Democrática do Congo | Um tremor raro a 86 km de Mwene-Ditu | Antes dele, o catálogo do USGS não tinha nenhum tremor deste tamanho a até 300 km desde 1973. |
| 2026-11-05, 5,1 | Tremor de magnitude 5,1 perto de Ushirombo, Tanzânia | Notável · 05 nov 2026 · Tanzânia | Um tremor raro perto de Ushirombo | O último tremor deste tamanho a até 300 km tinha sido em 2016. |
| 2026-11-10, 4,5 | Tremor de magnitude 4,5 perto de Yangzhou, China | Notável · 10 nov 2026 · China | Um tremor perto de Yangzhou | O epicentro ficou 20 km a sudeste de Gaoyou. |
| 2026-11-18, 5,9 | Tremor de 5,9 e réplicas no mar, a 88 km de Minas de Marcona, Peru | Sequência · 18 nov 2026 · Peru | Um tremor e suas réplicas ao largo de Minas de Marcona | Vieram 7 réplicas de magnitude 4 ou mais, a maior de 4,7. |
| 2026-11-05, 6,1 | Tremor de magnitude 6,1 na região de Fiji | Notável · 05 nov 2026 | Um tremor forte na região de Fiji | É uma réplica do terremoto de 6,2 de 10 de fevereiro de 2026, que teve o epicentro a 31 km dali. |
| 2026-11-23, 6,5 | Tremor de magnitude 6,5 na região de Vanuatu | Notável · 23 nov 2026 | Um tremor forte na região de Vanuatu | O foco ficou a 598 km de profundidade. |
| 2011-03-11, 9,1, Arquivo | Tremor de 9,1 e réplicas no mar, a 131 km de Sendai, Japão | Arquivo · Sequência · 11 mar 2011 · Japão | O grande terremoto de Tōhoku | Vieram 4.574 réplicas de magnitude 4,5 ou mais, a maior de 7,9. |
| 1906-04-18, 7,9, Arquivo | Tremor de magnitude 7,9 perto de San Francisco, Estados Unidos | Arquivo · Notável · 18 abr 1906 · Estados Unidos | O terremoto de São Francisco | O epicentro ficou no mar, perto de São Francisco. |
| 2004-12-26, 9,1, Arquivo | Tremor de 9,1 e réplicas no mar, a 95 km de Meulaboh, Indonésia | Arquivo · Sequência · 26 dez 2004 · Indonésia | O terremoto de Sumatra-Andamã | Vieram 3.473 réplicas de magnitude 4,5 ou mais, a maior de 8,6. |
| 1964-03-28, 9,2, Arquivo | Tremor de magnitude 9,2 a 142 km de Anchorage, Estados Unidos | Arquivo · Notável · 28 mar 1964 · Estados Unidos | O terremoto do Alasca | O epicentro ficou a 142 km de Anchorage. |

## Nomes consagrados

**Regra proposta:** só o nome que o próprio USGS dá ao evento, conferido na página do evento, e escrito na forma usual em português. O motor reconhece o evento por tempo, magnitude e lugar, com uma margem de 2 minutos, 0,2 de magnitude e 100 km, porque o Arquivo guarda o tempo arredondado ao minuto.

| No Arquivo | Nome no USGS | Evento no USGS | Nome proposto |
|---|---|---|---|
| 18/04/1906, M7,9 | The 1906 San Francisco, California Earthquake | `official19060418131226300_12` | O terremoto de São Francisco |
| 28/03/1964, M9,2 | The 1964 Prince William Sound, Alaska Earthquake | `official19640328033616_30` | O terremoto do Alasca |
| 26/12/2004, M9,1 | 2004 Sumatra - Andaman Islands Earthquake | `official20041226005853450_30` | O terremoto de Sumatra-Andamã |
| 11/03/2011, M9,1 | 2011 Great Tohoku Earthquake, Japan | `official20110311054624120_30` | O grande terremoto de Tōhoku |

Conferido em 01/12/2026, pelo serviço de eventos do USGS: os quatro eventos batem em tempo, até o segundo, e em coordenadas com os do Arquivo.

A lista completa, com cerca de 40 nomes, sairia dos eventos que o USGS nomeia, cada um com a sua página como fonte.

## Para você decidir

1. **A largura do cartão:** A, recomendada, ou B.
2. **1964:** o USGS usa "Prince William Sound, Alaska". Proponho "O terremoto do Alasca", a forma usual em português, em vez de traduzir o nome do estreito.
3. **2004:** proponho "Sumatra-Andamã", que segue o USGS. Em português também se usa "terremoto do Oceano Índico", que lembra o tsunami.
4. **As palavras de tamanho:** "um tremor", "um tremor forte" e "um grande terremoto".

## Correções de nome já feitas

- As 40 cidades romenas do GeoNames vêm com cedilha (Braşov), e o romeno usa vírgula embaixo (Brașov). A troca é por regra, para o país inteiro.
- Golmud, na China, vinha como "Guōlèmùdé", o nome em pinyin com tons.
- San Francisco passa a sair como São Francisco, como se escreve em português do Brasil.
