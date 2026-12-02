# Etapa 5, passo 5.2: o roteiro da reconstituição

02/12/2026. **Aprovado com ajustes e consolidado no mesmo dia (D55 e D56).** O resto do documento é a proposta como foi apresentada, mantida como registro. As capturas são do Chrome sem janela e estão em [capturas-etapa-5/roteiro](capturas-etapa-5/roteiro/).

## Consolidação

**Aprovado como proposto:**
- cinco capítulos;
- o relógio logarítmico nas réplicas, no lugar dos primeiros 3 dias;
- réplicas recentes com anel e antigas em pontilhado;
- o eixo como roteiro;
- 27 s com réplicas e 19 s sem elas.

**O tempo comprimido, dito na tela.**
- **O relógio grande** mostra sempre o tempo desde a ruptura: "T − 00:00:21", "T + 00:05:03", "T + 21 meses". A data e a hora exatas seguem no relógio do canto.
- **Uma linha de ritmo** logo abaixo diz quanto o tempo está acelerado em cada trecho: "Tempo 15 vezes mais rápido", "Tempo 48 vezes mais rápido", "Cada segundo aqui vale 5 dias". Parado, ela diz "Pausado". No fim, diz "Fim da reconstituição".
- **A linha de ritmo é só visual.** O leitor de tela anuncia a legenda de cada capítulo, e não o relógio a cada fração de segundo.

**Os controles.**
- **O botão principal** alterna entre Pausar, Continuar e Rever.
- **"‹ Anterior"** volta ao começo do capítulo. Se a cena acabou de entrar nele, volta ao capítulo anterior, como num tocador de música.
- **"Próximo ›"** salta para o capítulo seguinte. Nos dois saltos, a câmera volta a seguir o roteiro.
- **A barra de espaço** pausa e continua.
- **Arrastar o eixo** leva a cena para qualquer ponto.
- **Pausada,** a cena mostra também "Ler a prancha" e a volta.

![Tocando, pausado e no fim](capturas-etapa-5/roteiro/tira-controles.jpg)

**Profundidade no Arquivo (D56).**
- **O catálogo histórico** passou a guardar a profundidade do foco. Ela já vinha nos arquivos do ComCat guardados em `var/`, e só não era copiada, então não foi preciso baixar os 297 mil tremores de novo.
- **A rotina mensal:**
  - o coletor confere a idade do catálogo a cada hora;
  - quando ela passa de 31 dias, ele baixa de novo os anos recentes, refaz o catálogo e remonta o Arquivo;
  - `pnpm engine catalog` faz o mesmo na hora;
  - o `status` e o `/health` avisam quando o catálogo passa de 45 dias.
- **Sem profundidade** ficam 47 tremores do catálogo, todos anteriores a 1975, e 41 momentos do Arquivo. Neles, a legenda da ruptura diz: "O catálogo não registra a profundidade, então as ondas são calculadas como se o tremor fosse raso."
- **O Arquivo foi de 12.597 para 10.746 momentos.** Saíram 1.850, todos de magnitude 4,5 a 5,9, e nenhum de 7 ou mais. Quase todos (1.844) entravam só pela regra "perto de cidade grande", que mede a distância até o foco (D40). Sem profundidade, o Arquivo contava todo foco na superfície. O ao vivo sempre seguiu a regra completa.
- **Os textos do Arquivo** passam a falar da profundidade quando ela importa. O tremor de 1994 na Bolívia, a 631 km, abre com "O tremor ocorreu a 631 km de profundidade.".
- **A lista de revisão de 30 dias** não mudou.

**Medido na consolidação.**
- **Testes:** os 176 passam. Tipos e lint estão limpos.
- **No Chrome sem janela, com o build de produção:**
  - Agora e Arquivo a 60 quadros por segundo;
  - a reconstituição de Tōhoku e a do Mar de Bering a 60, inclusive no capítulo das réplicas.

## Resumo

| | Hoje | Proposta |
|---|---|---|
| Duração | 19 s, sempre | 27 s com réplicas e 19 s sem elas |
| Capítulos | Nenhum. O tempo acelera de 6 para 50 vezes até a onda P chegar a 70° | Antes, ruptura, a onda, réplicas e depois |
| Réplicas | Só as dos primeiros 11 minutos | Todas, até a última, com um relógio que acelera |
| Eixo | Do minuto antes até 12 minutos depois | O próprio roteiro, com os capítulos marcados e as réplicas em cada ponto |
| Arrastar o globo | Congela a onda pela metade (O8) | Solta a câmera, e a cena continua |
| Arrastar o eixo | Não faz nada durante a reconstituição | Avança ou volta a cena |
| Movimento reduzido | Animação igual | Cinco quadros fixos, um por capítulo |
| Anéis perto de 180° | Um traço podia cruzar o globo inteiro | Corrigido |

## 1. O roteiro

![Mar de Bering, foco a 10 km, os cinco capítulos](capturas-etapa-5/roteiro/tira-bering.jpg)

| Capítulo | Tela | Tempo do tremor | Relógio | Câmera |
|---|---|---|---|---|
| Antes | 3 s | De 45 s antes até a ruptura | Constante, 15 vezes | Perto do epicentro, aproximando devagar |
| Ruptura | 3 s | Da ruptura até 12 s depois. Num foco profundo, até 6 s depois de a onda P chegar à superfície | Constante | Perto |
| A onda | 11 s | Até a onda P chegar a 98°, uns 13 minutos | Acelera de forma contínua | Recua com a frente da onda P, como hoje |
| Réplicas | 8 s | Do fim da onda até a última réplica | Logarítmico | Volta para enquadrar a zona das réplicas |
| Depois | 2 s | Parado no fim | Parado | Parado |

**Num foco profundo,** o capítulo da ruptura espera a onda chegar à superfície. Em Vanuatu, a 598 km, a onda P leva 70 s.

![Vanuatu, foco a 598 km, sem réplicas: quatro capítulos e 19 s](capturas-etapa-5/roteiro/tira-vanuatu.jpg)

**As legendas** saem dos fatos do momento, uma por capítulo:

| Capítulo | Regra | Exemplo |
|---|---|---|
| Antes | O tremor anterior, se houver. Se não, o último do mesmo tamanho na região | "2 dias antes, um tremor de magnitude 7,3 sacudiu a mesma região." |
| Ruptura | Profundidade e magnitude. A partir de 70 km, quanto a onda leva para chegar à superfície | "A falha se rompe a 598 km de profundidade, com magnitude 6,5. A onda P leva 70 s para chegar à superfície." |
| A onda | As duas frases de hoje. A segunda entra quando a onda P passa de 25° | "Mais longe do epicentro, só os sismógrafos registram a passagem das ondas." |
| Réplicas | Por que o relógio acelera | "Depois vêm as réplicas. O relógio acelera, porque elas ficam cada vez mais raras." |
| Depois | A maior réplica e quando veio. Sem réplicas, até onde a onda chegou | "A maior réplica, de magnitude 6,0, veio 5 minutos depois." |

**A linha de baixo do cartão** segue o capítulo.
- **Ruptura e onda:** a contagem das estações, como hoje, marcada como reconstrução aproximada.
- **Réplicas:** um contador observado, com a mesma regra do texto, como em "40 réplicas de magnitude 4 ou mais até 30 de novembro de 2026". No fim, ele chega ao mesmo número do texto: 60 no Mar de Bering, 4.574 em Tōhoku.

**O eixo vira o roteiro.**
- **Os capítulos:** ficam marcados no eixo, com o nome no meio de cada um.
- **As réplicas:** aparecem nos seus pontos. No relógio logarítmico, elas se espalham pelo capítulo inteiro.
- **A cor:** continua sendo a luz no epicentro, só até o fim da onda. Nas réplicas, que atravessam meses, a cor fica neutra.
- **Arrastar o eixo:** leva a cena para aquele ponto.

## 2. O relógio das réplicas: proposta diferente da aprovada

A direção aprovada dizia "réplicas comprimindo até 3 dias". Com os dados à vista, recomendo outra coisa.

**O que os dados mostram.**
- **Sanriku, 1933:** 5 réplicas em 959 dias, nenhuma nos 3 primeiros. O capítulo ficaria vazio.
- **Tōhoku, 2011:** 4.574 réplicas em 3 anos. Os 3 primeiros dias mostram 990.
- **O Mar de Bering:** a sequência tem 2 dias, então as duas regras quase coincidem.

**A proposta:** um relógio logarítmico, do fim da onda até a última réplica.
- **Como anda:** cada década de tempo ganha o mesmo tempo de tela. De 15 minutos a 2 horas leva o mesmo que de 2 a 20 horas.
- **O motivo físico:** é a lei de Omori. O número de réplicas cai mais ou menos com o inverso do tempo, então elas chegam num ritmo quase constante.
- **O que se vê:** o relógio do cartão acelera, e a legenda diz por quê.

![Sanriku: 3 dias contra o relógio logarítmico](capturas-etapa-5/roteiro/comparar-sanriku.jpg)

![Tōhoku: 990 réplicas em 3 dias contra as 4.574](capturas-etapa-5/roteiro/comparar-tohoku-replicas.jpg)

**Como as réplicas aparecem.**
- **O problema:** a primeira versão acumulava todas as réplicas acesas. Em Tōhoku, isso virou uma mancha que cobria o Japão.
- **Agora, as recentes:** as que chegaram nos últimos 0,3 s de tela aparecem com o anel do tremor.
- **Agora, as antigas:** ficam só como um ponto pequeno e fraco. O pontilhado desenha a zona de ruptura ao longo da fossa sem esconder o mapa.

![Tōhoku, os sete momentos do roteiro](capturas-etapa-5/roteiro/tira-tohoku.jpg)

## 3. Arrastar o globo (O8)

- **Antes:** a câmera, o relógio e a onda eram uma tarefa só. Arrastar cancelava tudo, e a onda congelava.
- **Agora:** a câmera é separada. Arrastar solta só a câmera, que fica onde a pessoa a deixou, e a cena continua.
- **Arrastar o eixo:** também solta a câmera.

![Antes e depois do arrasto](capturas-etapa-5/roteiro/comparar-o8.jpg)

## 4. Movimento reduzido

- **Para quem pede menos movimento:** a reconstituição vira cinco quadros fixos, um por capítulo, com 3,5 s cada e corte seco entre eles.
- **Em cada quadro:** a legenda e o contador são os do capítulo.
- **No sistema de identidade:** fecha o último item em aberto do movimento reduzido.

![Os cinco quadros do movimento reduzido](capturas-etapa-5/roteiro/tira-reduzido.jpg)

## 5. A linha fina do passo 5.1

**Causa.** Os anéis são desenhados em traços. Quando um traço atravessa o meridiano de 180°, ele pulava de 179° para −179° e era desenhado pelo lado longo do globo. Isso explica três coisas:
- por que a linha aparecia no Mar de Bering e em Vanuatu, os dois perto de 180°;
- por que ela saía inteira numa captura e em pedaços na outra: dependia de o cruzamento cair num traço ou num vão;
- por que um círculo aparecia perto do polo.

**Correção.** O anel agora tem longitudes contínuas. Um teste confere anéis de 5°, 22,5° e 68° em três centros perto de 180°.

## 6. Hoje e proposta, no Mar de Bering

![Como é hoje](capturas-etapa-5/roteiro/tira-bering-hoje.jpg)

## 7. Celular

![Mar de Bering no celular](capturas-etapa-5/roteiro/tira-celular.jpg)

No celular, o nome "ruptura" some do eixo, porque o capítulo tem 3 s e o rótulo não cabe sem encostar nos vizinhos. É a mesma regra que já esconde rótulos que colidem.

## 8. Medido

- **Testes:** os 173 passam. Os novos cobrem o roteiro, o tempo, as legendas, o contador e os anéis perto de 180°.
- **Tipos e lint:** limpos.
- **Quadros por segundo durante a reconstituição**, no build de produção e no Chrome sem janela: 60 em Tōhoku, com 4.631 tremores na cena, e 60 no Mar de Bering. O capítulo das réplicas também fica a 60.
- **A sonda de 10 s em Agora e no Arquivo:** 60 e 60.

## 9. Achados

- **O Arquivo não tem profundidade.** O catálogo histórico guarda só posição, magnitude e minuto. Nos 12.597 momentos do Arquivo, a reconstituição conta o foco na superfície, e a legenda da ruptura não diz a profundidade.
  - **Efeito:** em tremores profundos do Arquivo, como o da Bolívia em 1994, a 631 km, a onda sai adiantada.
  - **Correção:** acrescentar a profundidade ao catálogo. Isso pede baixar o catálogo de novo, e combina com a rotina mensal de atualização, que já está registrada como pendência.
- **As luzes da noite no Arquivo** são as de 2016 (Black Marble), também em 1933. É uma escolha anterior a esta rodada, e fica fora deste passo.
- **O `/estudo`** mantém a reconstituição antiga, com o próprio código, porque é a referência congelada da identidade.

## 10. Para você decidir

1. **O relógio das réplicas:** logarítmico até a última réplica (recomendado), ou os primeiros 3 dias, como aprovado antes.
2. **As réplicas na tela:** recentes com anel e antigas em pontilhado (recomendado).
3. **O eixo como roteiro,** com os capítulos marcados e o arrasto que leva a cena (recomendado).
4. **A duração:** 27 s com réplicas e 19 s sem elas (recomendado). A alternativa é esticar os capítulos de um tremor sem réplicas até 25 s.
5. **A profundidade no Arquivo:** entra junto com a rotina mensal do catálogo (recomendado), ou agora, como passo próprio.
