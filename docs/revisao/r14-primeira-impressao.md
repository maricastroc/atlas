# A primeira impressão em Agora (R14)

**Aprovada (A + B) e consolidada em 01/12/2026 (D48).** A aprovação pediu cinco cuidados, todos atendidos.

**1. A contagem fala dos registros.**
- **Título:** "198 tremores registrados nas últimas 24 horas", e não "O planeta tremeu 198 vezes desde ontem".
- **Linha de cima:** diz o critério e a fonte: "Agora · magnitude 2,5 ou mais · USGS e EMSC".

**2. Quando uma sequência está em andamento.**
- **A regra.** Uma sequência ou um enxame fica em andamento enquanto o último tremor do grupo tem menos de 48 horas. É a regra da detecção (`ongoingHours`, ficha 4.3 em [como-funciona.md](../como-funciona.md)).
- **Quando deixa de ser atual.** O estágio gravado só é recalculado quando a detecção roda, e a detecção só roda com o coletor no ar. Por isso Agora confere as 48 horas de novo a cada pedido, com o último tremor do grupo. Passadas as 48 horas sem tremor novo, a sequência sai de Agora mesmo que o banco ainda diga "em andamento".
- **Notáveis.** Um momento notável é atual enquanto o tremor principal tem menos de 24 horas.

**3. A janela do texto é a janela contada.**
- **Dia calmo.** O motor conta os tremores com hora entre o instante do pedido menos 24 horas e o instante do pedido, inclusive nas duas pontas. A contagem dos de 4,5 ou mais usa a mesma janela. Dois testes conferem as bordas: um tremor de exatamente 24 horas entra, e um de 24 horas e 1 ms não entra.
- **Eixo de Agora.** Mostrava os tremores de 3,6 ou mais das últimas 24 horas, mais 3 horas de futuro vazio. A legenda que eu tinha proposto ("últimas 27 horas") estava errada. O corte passou para 3,5, e a legenda diz "Tremores de magnitude 3,5 ou mais nas últimas 24 horas".

**4. A câmera só se move quando a pessoa pede.**
- **Abertura.** O globo vai até o acontecimento em destaque uma vez, quando os dados chegam, e só se a pessoa ainda não mexeu no globo.
- **Atualizações.** As atualizações de cada minuto nunca movem a câmera.
- **Voltar.** "Voltar para agora" leva ao acontecimento em destaque, ou à linha do anoitecer se não houver um.
- **Movimento reduzido.** Com a preferência do sistema, o voo é instantâneo.

**5. Atual e histórico continuam distintos.**
- **Atual:** a manchete leva "Em andamento" ou o tipo e a idade ("Notável · há 3 h") em sódio.
- **Histórico:** o "Neste dia" fica só na coluna ao lado, com o "∗", a data e o ano. Aberto, ele mostra "Arquivo" na linha de cima.

**Fonte atrasada não é dia calmo.**
- **O sinal.** O `/now` passa a dizer quando foi a última busca bem-sucedida no USGS ou no EMSC (`collectedAt`).
- **O limite.** As buscas desses endereços acontecem a cada minuto. Se a última passou de 15 minutos, a tela não mostra o cartão do dia calmo: mostra "Os registros das fontes estão atrasados", com a hora da última busca, e diz que não dá para afirmar que o dia está calmo.
- **Para o R19.** O resto, como avisar quem mantém o motor e marcar também o cartão de um momento quando a fonte atrasou, fica para o R19.

![Antes e depois, com a sequência em andamento](capturas-onda-3/r14-final/antes-depois-1-agora.jpg)

![Sem momento atual: dia calmo e fontes atrasadas](capturas-onda-3/r14-final/estados-sem-momento.jpg)

![No celular](capturas-onda-3/r14-final/celular.jpg)

Os dois estados sem momento atual foram simulados nas capturas: o Chrome do projeto intercepta a resposta do `/now` e tira os momentos, ou atrasa a última busca para 29 horas. O código não tem chave para isso.

**Medido.** No Chrome do projeto, sonda de 10 s a 60 Hz: Agora e Arquivo a 60 quadros por segundo, p95 de 17,5 ms. A partir daqui, as sondas rodam no Chrome. Os 149 testes passam.

O texto abaixo é a proposta como foi apresentada.

---

01/12/2026. Onda 3, item R14 do [diagnóstico](diagnostico.md), com a decisão 7. Agora foi avaliado como por alguém que nunca ouviu falar do Atlas.

**Como foi feito.**
- **Dados de hoje.** O coletor estava parado desde 30/11, então rodei uma coleta do USGS e do EMSC antes das capturas.
- **O que os dados mostram.** Há uma sequência de magnitude 7,4 em andamento no Mar de Bering desde 30/11 às 3h07 UTC, e 195 tremores no mundo nas últimas 24 horas. Nenhum momento começou nas últimas 24 horas.
- **Chaves temporárias.** As alternativas rodam no motor real, com `?variante=` no site e duas opções temporárias no `/now` do motor.
- **Dia calmo.** É simulado tirando os momentos atuais.

Nada disso está consolidado.

## Resumo

**Recomendação: A + B.**
- **A:** a manchete de Agora sempre fala do presente.
- **B:** o globo abre onde está essa manchete.

Nenhuma das duas acrescenta caixa, tutorial ou painel. O que muda é a ordem do que se diz, os textos e para onde a câmera olha.

| Pergunta | Hoje | Com A + B |
|---|---|---|
| O propósito se entende? | Só pela palavra "terremoto" num título sobre 1928 | A manchete diz o que está acontecendo com o planeta agora |
| Fica claro o que é agora e o que é Arquivo? | A manchete de "Agora" é um item do Arquivo | A manchete é sempre de agora; o "Neste dia" fica ao lado |
| Desperta curiosidade? | O globo mostra a Europa à noite e o cartão fala do Chile | O cartão e o globo falam do mesmo lugar |
| As ações são intuitivas? | "Ver o momento" leva a 1928; "Abrir o arquivo" não diz o que há lá | "Ver o momento" leva ao que está acontecendo; "Os maiores desde 1900" diz o que se vai ver |
| E num dia calmo? | "Nenhum momento nas últimas 24 horas" | "O planeta tremeu 195 vezes desde ontem" |

![Agora hoje](capturas-onda-3/r14/comparar-1-agora.jpg)

## 1. O que vê quem chega hoje

- **O propósito.** O nome diz "o planeta agora", e o globo mostra as luzes das cidades. A palavra "terremoto" só aparece no título, que fala de um tremor no Chile em 1928. Dá para achar que o Atlas é um globo de luzes noturnas, ou um site de história.
- **Agora e Arquivo.** A linha de cima do maior texto da tela diz "Arquivo · Notável · 1 dez 1928". Enquanto isso, o relógio diz "Agora". Na coluna da direita, a primeira frase é "Nenhum momento nas últimas 24 horas", e logo abaixo vem o mesmo tremor de 1928, repetido.
- **O que está acontecendo de verdade não aparece.**
  - A sequência no Mar de Bering começou há 40 horas, então fica fora da janela de 24 horas, mesmo continuando ativa.
  - O maior tremor do dia, de magnitude 5,2, é uma réplica dela.
  - Os 195 tremores do dia aparecem só como traços finos no eixo, sem nome.
- **Curiosidade.** O globo é bonito, mas olha para a Europa à noite, onde nada está acontecendo, e o cartão fala do Chile.
- **Ações.** "Ver o momento" leva a 1928. "Abrir o arquivo" não diz o que há lá dentro. A legenda do eixo diz "Luz em 34° N 5° O, o centro da imagem", que é uma coordenada, e não uma explicação.
- **Dia calmo.** A tela abre com uma negativa e cai para a história.

## 2. A: o presente primeiro

**Composição e textos.**
- **A manchete é sempre do presente.** É o momento atual mais relevante. Uma sequência que segue em andamento conta como presente, mesmo que tenha começado há mais de 24 horas. A linha de cima diz "Em andamento · começou há 40 h".
- **Num dia calmo, a manchete é o próprio dia:**
  - título "O planeta tremeu 195 vezes desde ontem";
  - abertura "Nenhum tremor foi fora do comum. O maior foi no Mar de Bering.";
  - números: 5,2, magnitude do maior, e 13 tremores de magnitude 4,5 ou mais, os dois observados;
  - ação "Ver o maior no globo", que vira o globo para o maior tremor do dia.
- **O "Neste dia" sai da manchete** e fica só na coluna ao lado, com o "∗". Assim ele deixa de competir com o presente e passa a ser um convite à história.
- **Coluna ao lado:** "Momentos recentes" quando há momentos, e nenhum título negativo quando não há.
- **"Abrir o arquivo"** vira "Os maiores desde 1900". No celular, fica só "Arquivo", porque o texto longo não cabe na fileira compacta.
- **Legenda do eixo:** "Tremores das últimas 27 horas · a cor é a luz do dia no centro da imagem". Ela diz o que são os traços e a faixa, no lugar da coordenada.

![Um dia calmo](capturas-onda-3/r14/comparar-2-dia-calmo.jpg)

**O que muda no motor.** O `/now` passa a incluir as sequências em andamento e um resumo do dia: quantos tremores de 2,5 ou mais, e onde foi o maior. O lugar usa a mesma regra dos títulos ("no Mar de Bering", "perto de…", "a 83 km de…"), que virou uma função compartilhada.

## 3. B: o globo abre no acontecimento

Esta é a decisão 7, que estava aberta.
- **Quando a manchete é um momento atual,** o globo sai da linha do anoitecer e vai até ele: 9.000 km de distância, um pouco inclinado, com o arco das Aleutas, a Kamchatka e o Alasca no quadro.
- **Num dia calmo,** a abertura continua na linha do anoitecer, como no sistema de identidade, e "Ver o maior no globo" leva até o maior tremor quando a pessoa quiser.

**Por que B.** A lição do R13 vale aqui também: o texto e o planeta precisam se encontrar na primeira imagem. Na linha do anoitecer, o cartão fala de um lugar que não está na tela.

**A alternativa mais conservadora** é abrir no acontecimento só quando ele tem menos de 6 horas, como a decisão 7 sugeria. Com os dados de hoje, a tela continuaria abrindo na Europa à noite. Recomendo B sem esse limite: uma sequência em andamento é a notícia, tenha ela 2 ou 40 horas.

## 4. Celular

As mesmas mudanças. A fileira compacta passa a mostrar o numeral do momento atual (I), o "Neste dia" e "Arquivo".

![No celular](capturas-onda-3/r14/comparar-3-celular.jpg)

## Cuidados e limites

- **"Fora do comum"** simplifica os critérios de detecção: quer dizer que nenhum tremor do dia virou momento. Num dia calmo de verdade, é exato. Nesta simulação, não é, porque a réplica de 5,2 pertence a uma sequência em andamento.
- **A contagem do dia** usa os tremores de 2,5 ou mais das duas fontes juntas, nas últimas 24 horas. É dado observado.
- **"Em andamento"** segue o ciclo de vida do motor: a sequência sai do presente quando o motor a fecha.
- **Fica para a consolidação:** a sequência em andamento quase não se vê no globo, porque as réplicas ficam escondidas sob o anel do tremor principal. Dá para resolver depois, sem elemento novo. **Conferido em 01/12:** desde a D49, as marcas não disputam profundidade, e as réplicas aparecem como anéis sobrepostos dentro do halo ([captura](capturas-onda-3/fechamento/agora-1440.jpg)).

## Achado de passagem

O nome "Estação Espacial" ainda saía pela borda direita. A largura estimada por letra era pequena demais para maiúsculas espaçadas. Já está corrigido e entra com a consolidação.

## Para você decidir

1. **A, o presente primeiro:** a manchete de Agora sempre do presente, com as sequências em andamento, o cartão do dia calmo, o "Neste dia" só ao lado e os textos novos.
2. **B, o globo abre no acontecimento** quando a manchete é de agora (recomendado), ou só quando ele tem menos de 6 horas.
3. **Textos:** "Os maiores desde 1900", "Arquivo" no celular, a nova legenda do eixo e o título do dia calmo.
