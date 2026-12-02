# Plano revisado depois do diagnóstico

30/11/2026. Resposta à estratégia intermediária: corrigir toda a estrutura do Atlas e reduzir por um tempo o que ele afirma. Os itens N, R e O são os do [diagnóstico](diagnostico.md).

## Andamento

- **Onda 1:** feita em 30/11, seguindo por padrão a recomendação A (placas na forma reduzida). A decisão B fica para o processo 2.3. Fichas dos processos em [../como-funciona.md](../como-funciona.md), decisões D32 a D36 em [../decisoes.md](../decisoes.md), capturas em [capturas-onda-1](capturas-onda-1/). Ficaram de fora: a emenda em 180° (D36), a escolha da faixa azul (captura 08) e a sonda no Safari.
- **Onda 2:** processo 2.1, réplicas e sequências, feito em 01/12. Ficha 4.5 em [../como-funciona.md](../como-funciona.md) e decisão D37. Processo 2.2, raridade e histórico numa busca só, feito em 01/12. Ficha 4.6 e decisão D38. Aprovado, com a correção das réplicas de tremores fora da vista do ao vivo (ficha 4.5, decisão D39). Processo 2.3, relevância, feito em 01/12, com a decisão B seguindo a recomendação. Ficha 4.7 e decisão D40. Aprovado. Processo 2.4, lugar e distâncias, feito em 01/12. Ficha 4.8 e decisão D41. Aprovado. Processo 2.5, placas, feito em 01/12. Ficha 4.9 e decisão D42. Com ele a onda 2 termina (PR 7).
- **Onda 3:** começou em 01/12. Organização do código (R21) feita: o produto não importa mais nada do protótipo, os tipos de resposta do motor ficam em `packages/domain/src/api.ts`, e há um módulo de palavras e um `BasisMark` só. Títulos e aberturas aprovados em duas rodadas e integrados: ficha 4.10 e decisão D43. A sonda do Safari, pendente desde a onda 1, rodou: 60 e 59 quadros por segundo. R12 aprovado e consolidado: [r12-elementos-graficos.md](r12-elementos-graficos.md) e decisão D44. Usabilidade aprovada e consolidada: halo, piso de 12 px, coluna e marcas do Arquivo e nome da base no celular, em [usabilidade.md](usabilidade.md) e na decisão D45. **Antes da publicação:** resolver a emenda em 180° e os anéis quebrados da reconstituição. Para os anéis, a próxima hipótese é a gravação de profundidade entre camadas, que quebrava as marcas do Arquivo do mesmo jeito. R13 aprovado com ajustes e consolidado: o Arquivo abre onde a lista está, com os numerais no globo, localizar separado de abrir e o globo mostrando só o resultado do filtro, em [r13-arquivo.md](r13-arquivo.md) e na decisão D46. R17 consolidado: nada sai da tela nem se sobrepõe no celular, e o Arquivo cabe acima do painel, em [r17-celular.md](r17-celular.md) e na decisão D47. R14 aprovado e consolidado: Agora fala do presente, inclui as sequências em andamento, separa dia calmo de fonte atrasada e abre o globo no acontecimento, em [r14-primeira-impressao.md](r14-primeira-impressao.md) e na decisão D48; a decisão 7 está fechada. As sondas de quadros por segundo passam a rodar no Chrome do projeto. Defeitos de antes da publicação, em [defeitos.md](defeitos.md) e na decisão D49: anéis da reconstituição e emenda em 180° corrigidos; conexão com o Postgres mitigada no motor; retângulos da Prancha corrigidos (a transição espera os ladrilhos). As sondas e capturas rodam no Chrome sem janela. A "hora local" errada de tremores no mar também foi corrigida. Coletor parado sem aviso resolvido (R19, parte da coleta): `GET /health`, aviso no `pnpm engine status` e o relógio da tela, em [r19-coleta.md](r19-coleta.md) e na decisão D50. O resto do R19 já estava feito num commit anterior desta revisão (`d2d991b`) e foi conferido; o R19 está completo. Opcionais aprovados com ajustes e consolidados, em [opcionais.md](opcionais.md) e na decisão D51: 49 nomes consagrados, com o nome em português quando fontes confiáveis o sustentam; "Antes, nesta área" folheia a Prancha, com "Prancha anterior" e o voltar do navegador; os ícones não voltam. A sonda de 10 s no Chrome sem janela deu 60 quadros por segundo em Agora e no Arquivo, então o R18 não entra. **Onda 3 encerrada em 01/12.** Fechamento: a lista de revisão refeita a partir das capturas gravadas saiu idêntica à de 30/11, porque a onda 3 não mexeu na detecção; a sonda é a dos opcionais; a sequência em andamento, que o R14 deixou para a consolidação, já aparece no globo como anéis sobrepostos dentro do halo desde a D49; as capturas finais estão em [capturas-onda-3/fechamento](capturas-onda-3/fechamento/). **Próximo:** a expansão funcional, começando pelo que o plano põe depois das ondas.

## Pendências conferidas ao fechar a onda 3

Conferidas em 02/12/2026, a pedido, antes de fechar o ramo.

| Pendência | Situação | O que falta | Quando |
|---|---|---|---|
| Hora no oceano | **Resolvida** (D49). Sem cidade a até 500 km, a tela segue a descrição e mostra a hora em UTC, sem chamar de hora local | Nada | Fechada |
| Monitoramento da coleta (R19) | **Resolvido no código** (D50): `GET /health`, aviso no `pnpm engine status` e o relógio da tela | Em produção, o coletor como serviço próprio na VPS, que volta sozinho se cair, e um monitor externo que chama o `/health` e avisa alguém quando ele não responde 200. Aqui o coletor só roda quando é chamado | Na publicação, com a VPS |
| Corte entre o Arquivo e o ao vivo | **Aberta, defeito achado nesta conferência.** O Arquivo termina no tremor mais antigo do ao vivo. A consulta de atualização do USGS (D35) trouxe em 01/12 e 02/12 revisões de três tremores de outubro, de 06/10, 17/10 e 27/10, e o início do ao vivo recuou de 31/10 para 06/10. O Arquivo remontado em 02/12 termina em 06/10, e 17 momentos de 06/10 a 31/10 ficaram fora dos dois lados no banco local | Guardar o início do ao vivo uma vez, na primeira coleta completa, em vez de calcular pelo tremor mais antigo. Depois, remontar o Arquivo | Antes da etapa 5. É um passo pequeno, com teste |
| Atualização do catálogo histórico | **Aberta.** O catálogo vai até 28/11/2026 e é atualizado à mão (`node scripts/context-data.ts history`). A partir de 04/01/2027, a busca de 37 dias passa do fim do catálogo, e a réplica de um terremoto anterior só é vista se ele estiver num momento carregado | Uma rotina mensal de atualização, com o resumo dos dados mudando de versão e os textos refeitos pelo motor | Antes da publicação |

## Veredito

A estratégia está certa, e eu a adotaria quase inteira. Ela troca um conjunto largo de afirmações frágeis por um conjunto menor que dá para provar, sem perder o que o Atlas tem de próprio: escolher, agrupar e explicar os momentos.

Discordo em dois pontos e ajusto um terceiro:

1. **Placas.** Em vez de adiar, manter numa forma reduzida. É a única parte do texto que responde "por que aqui?", e os erros encontrados (N4) estão todos em tremores a partir de 70 km de profundidade, com correção pequena.
2. **População.** Adiar a estimativa publicada, sim. Mas a detecção usa a população por dentro (`detect.ts:49-79`). Sem ela, tremores perto de grandes cidades fora dos Estados Unidos somem do destaque. Proponho um sinal interno simples, a maior cidade por perto, que não aparece no texto.
3. **Raridade e histórico.** Hoje são duas contas diferentes sobre o mesmo catálogo: a raridade extrapola uma taxa, o histórico conta tremores. As duas podem se contradizer no mesmo momento. Proponho uma conta só, que serve à pontuação e à frase.

## O que o Atlas continua produzindo

Depois da redução, estas informações continuam sendo derivadas pelo próprio Atlas, por processos determinísticos. É isso que o separa de um visualizador de APIs.

| Informação | Base | Processo |
|---|---|---|
| Um tremor só, a partir de registros do USGS e do EMSC | calculado | Fusão |
| O tremor principal e as réplicas | calculado | Agrupamento por janelas de espaço e tempo |
| Por que este tremor merece atenção | calculado | Relevância por força, impacto observado e raridade regional |
| Se é raro naquele lugar | calculado | Taxa do lugar, só onde o catálogo é completo |
| A posição na história do lugar | calculado | Busca no catálogo com regras de cobertura |
| Onde, em palavras, e a que distância das cidades | calculado | GeoNames e Natural Earth |
| A que horas foi no lugar | calculado | Fuso da cidade de referência |
| O que mudou desde o primeiro registro | observado e calculado | Revisões das fontes e ciclo de vida do momento |
| Em que tipo de fronteira de placas, para tremores rasos | calculado | PB2002, se a forma reduzida for aceita |
| Quanto mais energia que a maior réplica | calculado | Relação entre magnitude e energia |
| A reconstituição: ondas, estações e réplicas no tempo | reconstrução aproximada | Etapa 5 |
| O Arquivo de 1900 até hoje | calculado | O mesmo motor sobre o catálogo histórico |

Vêm prontos das fontes, e o Atlas só os mostra com a base declarada: magnitude, profundidade, relatos de quem sentiu e o indicador de tsunami.

## As propostas, uma a uma

### 1. Magnitude, profundidade, localização, data e horário

**Manter.** Dois ajustes:
- **Horário** passa a ter três nomes, cada um com um papel: "hora local" no texto, com o fuso da cidade de referência no detalhe; "UTC" no detalhe; "no seu horário" só na interface. No mar, longe de cidade, não há hora local: o texto usa UTC e não aparece mais "hora solar". Isso resolve N8 com menos vocabulário do que o diagnóstico propunha.
- **Localização** inclui corrigir o nome: hoje São Francisco 1906 sai "perto de Parkside", um bairro (R2), e Tōhoku sai "no Oceano Pacífico" (R1).

### 2. Iluminação dinâmica do planeta

**Manter.** O módulo do Sol continua desenhando o globo, e sai só do texto (item 11). Dois defeitos da iluminação entram na onda 1: a emenda escura no meridiano de 180° e a faixa azul no terminador, que contradiz o sistema de identidade.

### 3. Distâncias até cidades próximas

**Manter.** Depende de limpar o arquivo de cidades, tirando as entradas de bairro e distrito (código PPLX do GeoNames). A limpeza entra na onda 1.

### 4. Relatos de quem sentiu

**Manter, com dois cuidados.**
- Os relatos vêm do formulário Did You Feel It? do USGS, muito mais usado nos Estados Unidos. Um tremor sentido por milhões no Japão ou na China pode ter poucos relatos. Por isso a ausência de relatos nunca vira "ninguém sentiu".
- O número cresce durante dias, então só fica certo depois de N11 (revisões tardias).

### 5. Relevância por impacto observado e raridade regional

**Manter. É o centro do produto.**
- Os sinais de impacto do USGS (significância, relatos e alerta PAGER) têm o mesmo viés do item 4. Ürümqi, M5,0 com uma cidade de 4 milhões a 52 km, ficaria de fora só com eles.
- **Ajuste:** um sinal interno de proximidade, a população da maior cidade a uma distância que cresce com a magnitude. É um número só do GeoNames, sem soma e sem raio de percepção. Entra na pontuação e não é publicado.

### 6. Identificação de réplicas

**Manter, e fazer primeiro na onda 2.** Relevância, histórico e títulos dependem de saber qual é o tremor principal.
- **Simplificação em relação ao diagnóstico:** janela clássica de Gardner e Knopoff sem encadeamento, extensão pelo comprimento da ruptura para M7,5 ou mais, e piso fixo de magnitude para contar.
- A profundidade fica fora da primeira versão. Entra só se os casos de referência mostrarem que faz falta.

### 7. Comparações históricas só com cobertura

**Manter.** As regras de N5 entram já na onda 1, porque só removem frases. Na onda 2, histórico e raridade viram uma conta só (ajuste 3 do veredito).

### 8. Suspender os enxames

**Concordo em suspender a publicação.**
- **Evidência:** nos 30 dias, 9 enxames, 3 no destaque. Um deles é a atividade normal da placa em subducção, a 175 a 250 km sob a Argentina (R8). Os outros dois, na Nova Zelândia e na Tanzânia, ainda não foram conferidos contra boletins locais. O método depende de N1 e de uma taxa de fundo sem réplicas.
- **Como preservar:** a detecção continua classificando, mas o motor não grava nem publica. A lista de revisão mostra os candidatos numa seção à parte, e vai juntando evidência para a volta. O maior tremor de um grupo suspenso ainda pode virar notável sozinho. Os casos de Reykjanes e Santorini continuam nos testes.
- **Contraponto:** o enxame é dos poucos momentos que quase só o Atlas mostraria, e está em "o que torna o Atlas original" no [plano da fase 1](../fase-1.md). A suspensão deve ter volta marcada: um processo próprio, com R8, quando você decidir.

### 9. Adiar as estimativas de população

**Concordo em adiar a estimativa publicada.**
- Fazer direito exige fonte nova (GHS-POP) e uma equação de intensidade (R10, esforço grande). O que existe hoje erra para os dois lados: infla com bairros e zera com a profundidade (N3), e usa a população de hoje em 1906 (N6).
- Saem do texto a população, o raio de percepção e a frase "nenhuma cidade no raio".
- Fica o sinal interno do item 5.

### 10. Adiar as placas

**Contraponto: manter numa forma reduzida.**
- O Atlas promete explicar o fenômeno para quem não é especialista. Sem placas, o texto diz o quê, onde e quando, mas não por quê.
- Os erros de N4 são todos de tremores intermediários e profundos. A forma reduzida:
  - abaixo de 70 km e a até 150 km de uma fronteira: o tipo da fronteira, como hoje;
  - a partir de 70 km: só a classe de profundidade, com a explicação na ficha "Profundidade";
  - "no interior da placa" só muito longe de qualquer fronteira, para não chamar de interior o Tibete ou o Irã, que são faixas largas de colisão. A distância é medida na onda 2.
- A fonte (PB2002) já está no projeto, com a licença conferida.
- Se você ainda preferir adiar, é uma frase a menos, sem custo.

### 11. Retirar a altura do Sol e o pôr do Sol

**Concordo.** Hoje a abertura de todo momento fala da luz (R4). Ela passa a abrir com a data, a hora local e o fato principal. A luz pode voltar na onda 3 como uma oração curta e sem número, quando for o fato mais interessante: um tremor no amanhecer, ou de madrugada numa cidade grande.

### 12. Ondas sísmicas na reconstituição

**Concordo.** Duas correções ao diagnóstico:
- A tabela atual de tempos de percurso foi escrita de memória (`packages/core/src/waves.ts`). É a base mais frágil da reconstituição.
- O serviço da EarthScope que citei em R11 foi aposentado, como o plano da fase 1 registra desde 29/11. Corrigi o diagnóstico. A origem da tabela é decisão da etapa 5.

Até lá, as ondas continuam marcadas como reconstrução aproximada, e as duas frases erradas da reconstituição (N19) saem na onda 1.

### O que a estratégia não mencionou

- **Energia entre o principal e a maior réplica:** manter. É uma relação conhecida, e didática. Arredondar sem decimal (R5) e marcar como aproximada quando os tipos de magnitude diferem (O7).
- **Indicador de tsunami:** manter, com a nota atual, que já é honesta.
- **Classe de profundidade** (raso, intermediário, profundo): manter. É uma classificação padrão.
- **Quantidade de momentos por dia:** é resultado, não alvo. Entre a onda 1 e o processo 2.3 o destaque fica mais vazio, sem enxames. Volta a ser medida depois de 2.3.

## Como guardar o que fica adiado

- O código fica no lugar, com os testes rodando. Saem só as chamadas na publicação e no texto. Nenhum sistema de chaves para ligar e desligar.
- O `como-funciona.md` ganha uma seção "Adiado", com uma entrada para cada um: o que fazia, por que saiu, o que falta para voltar e onde está o código.
- Ao fim de cada onda, o Arquivo é remontado e as descrições são geradas de novo. Nenhuma frase antiga sobra no banco.

| Adiado | Onde fica | O que falta para voltar |
|---|---|---|
| Enxames | `detect.ts`, classificação e teste de Poisson | R8: só rasos, taxa de fundo sem réplicas, conferência de casos |
| População e raio de percepção | `context.ts`, `exposedPopulation` e `feltRadiusKm` | Fonte de população com data (GHS-POP) e equação de intensidade (R10) |
| Luz no epicentro | `describe/light.ts` | Uma regra de quando a luz é o fato mais interessante (R4) |
| Placas, se você preferir adiar | `describe/plates.ts` | A forma reduzida do item 10 |
| Ondas com profundidade | `packages/core/src/waves.ts` | Fonte da tabela, na etapa 5 |

## Como cada processo é documentado e validado

Cada processo mantido ganha uma ficha no `como-funciona.md`, sempre com as mesmas oito partes:
1. A pergunta que responde, e por que interessa a quem usa.
2. Os dados que usa, e de onde vêm.
3. O método matemático, estatístico ou científico.
4. Como funciona, com um exemplo real.
5. Os parâmetros, com a justificativa de cada um.
6. As limitações.
7. Como o resultado é validado.
8. Onde está no código.

A validação segue sempre os mesmos quatro passos:
1. **Casos de referência** escritos antes de mexer, com o resultado esperado e de onde vem essa expectativa.
2. **Invariantes como testes,** por exemplo "nenhuma réplica fora da janela do seu tremor principal".
3. **A lista de revisão dos 30 dias** antes e depois, com cada diferença explicada.
4. **A sua leitura da ficha** antes de começar o próximo processo.

Cada processo tem uma versão. A descrição gravada guarda as versões de que dependeu, e a lista de revisão mostra o que mudou entre uma versão e outra.

## As três ondas, reorganizadas

### Onda 1: estrutura e honestidade

Não depende de decisão nova além deste plano. São três PRs. O 1c mexe só no site e pode correr ao lado dos outros dois. Cada PR leva os testes de R22 que lhe cabem.

**1a. Motor e dados**
- **Coleta:** revisões depois de 24 horas, pela consulta do USGS com `updatedafter`, conferida na documentação no dia (N11). Recuperação de falha de banco e desligamento limpo (N13). Versão do Node fixada (O5).
- **Normalização e fusão:** tolerância de magnitude conforme o tipo, e duplicatas do próprio USGS pelo campo `ids` (R9).
- **Cidades:** arquivo regenerado sem as entradas de bairro (parte de N3 e R2).
- **Momentos:**
  - reconciliação sem identificadores repetidos nem órfãos (N10);
  - congelamento depois de 3 dias sem atividade (N9);
  - identificadores do Arquivo determinísticos (R23);
  - Arquivo cortado no início do ao vivo (N12).
- **Texto gravado:** a descrição é gerada quando a detecção salva o momento, com as versões do método e dos dados (N12). O texto deixa de depender do dia em que é lido: hoje o ano aparece ou não conforme a data atual (`describe.ts:75`).
- **Concorrência e API:** travas por comando e `verify` que confere também as revisões (R19). Validação de parâmetros e cache (R20).
- **Fichas:** coleta e revisões, fusão, ciclo de vida do momento e geração do texto.

**1b. O que o texto afirma**
- **Sai:** população, raio de percepção, altura do Sol e pôr do Sol.
- **Placas:** a forma reduzida do item 10, ou nada, conforme a sua decisão (N4).
- **Histórico:** as regras de cobertura de N5.
- **Réplicas:** o piso escrito no texto, como em "39 réplicas de magnitude 2,5 ou mais", e a contagem fora do título (parte de N2).
- **Enxames:** fora da publicação, com os candidatos na lista de revisão.
- **Durações e relógios:** N7, e N8 com os três nomes do item 1.
- **Acabamento:** espaço inseparável entre número e unidade, "1 pessoas", decimal em "cerca de", energia aproximada entre tipos de magnitude (R5, O7).
- **Fichas:** a seção "Adiado".

**1c. Site**
- Trocas de cena (N14), layout (N15), globo vazio em momentos de dias atrás (N16), hidratação (N17), rótulo da Estação (N18), frases da reconstituição (N19), foco do teclado (N20).
- Erros visíveis e endereço que acompanha o momento (R15). Acessibilidade (R16).
- A emenda em 180° e a faixa azul do terminador (parte de R12), com captura antes e depois.
- O filtro "Enxames" sai do Arquivo enquanto a publicação estiver suspensa.
- Os pequenos detalhes de O8: o ano final fixo no eixo das décadas, a pinça que escolhe um lugar sem querer e os temporizadores de troca de tratamento.

**Fechamento:** lista de revisão refeita, sonda de 10 s no Safari e capturas antes e depois.

### Onda 2: um processo científico por vez

Cada processo só começa depois do seu ok na ficha do anterior. A ordem segue as dependências.

| Processo | Itens | Casos de referência |
|---|---|---|
| 2.1 Réplicas e sequências | N1, N2 | Tōhoku 2011, Panamá e Ruteng do mês de teste, Turquia 2023, Noto 2024, Kamchatka 2025 |
| 2.2 Raridade regional e histórico, numa conta só | R7, N5 | Tual, um tremor brasileiro, uma dorsal remota, um lugar sem nenhum registro |
| 2.3 Relevância | R6 e o sinal de proximidade | Os cinco esquecidos da tabela do diagnóstico, as três dorsais remotas que entraram |
| 2.4 Lugar e distâncias | R1, R2 | São Francisco 1906, Alasca 1964, Maule 2010, Tōhoku 2011, Sumatra 2004 |
| 2.5 Contexto tectônico, se mantido | N4 | Vanuatu a 598 km, Argentina a 175 km, Islândia, San Andreas, Tibete, um tremor brasileiro |

- **2.2 depende de 2.1** porque a taxa de um lugar deve contar tremores principais, não réplicas.
- **2.3 depende de 2.1 e 2.2.** É também onde a quantidade de momentos por dia volta a ser medida.
- **2.4 é independente,** e pode trocar de lugar com 2.3 se você quiser ver os títulos melhorarem antes. Simplificação de R1: a região Flinn-Engdahl, que o EMSC já manda, quando houver; "no mar, a tantos km de" uma cidade grande a até 300 km; o nome do oceano só em último caso. A tradução cobre só as regiões que aparecem.

### Onda 3: conteúdo e interface, com proposta visual antes

- **Títulos** (R3): 20 títulos reais reescritos pela regra, para você aprovar o tom. Depende de 2.1 a 2.4.
- **Aberturas** (R4), já sem os números do Sol.
- **O que falta de R12:** um "Como ler", a órbita da Estação só em Agora e o rótulo das estações na reconstituição.
- **Arquivo** (R13), **primeira impressão em Agora** (R14, com a decisão 7) e **celular** (R17).
- **Organização do código** (R21), no começo da onda, porque mexe nos mesmos arquivos.
- **Desempenho do React** (R18), só se a sonda do Safari mostrar perda.
- **Opcionais que cabem:** nomes consagrados (O1), "Antes, nesta área" (O2) e os ícones dos tipos de momento (O3), que continuam em aberto no sistema de identidade.

A onda 3 não precisa esperar a onda 2 inteira. Só títulos e aberturas dependem dela. As propostas visuais do Arquivo, de Agora e do celular podem ser preparadas enquanto você lê as fichas da onda 2.

### Depois das ondas

1. **Etapa 5, reconstituição:** a origem da tabela de ondas, com profundidade (R11), e a onda que congela ao arrastar o globo (O8).
2. **Volta dos enxames,** quando você decidir, com R8.
3. **Segunda categoria.**

Ficam fora do horizonte: GHS-POP e a equação de intensidade (R10), e as fontes de O4 (boletim sísmico brasileiro, Slab2 e HYDE). A reconstrução mais rápida do catálogo (O6) só entra se a remontagem do Arquivo depois de cada processo ficar lenta demais.

## Decisões, revistas

| Decisão do diagnóstico | Agora |
|---|---|
| 1. Agrupamento clássico e piso de réplicas | Entra em 2.1. Você aprova pela ficha, com os casos à vista |
| 2. Consulta de atualização do USGS | Coberta pela sua estratégia, que pede resolver a perda de revisões. Mesma fonte, sem dependência nova. Considero aprovada |
| 3. Critérios de impacto observado | Aprovada pela estratégia. O detalhe sai na ficha de 2.3 |
| 4. Descrição gravada na detecção | Aprovada pela estratégia, que pede versionamento dos textos |
| 5. GHS-POP | Sai do horizonte junto com a população |
| 6. Tabelas de ondas | Vai para a etapa 5, com a origem a rever |
| 7. Abertura em Agora | Fechada no R14 (D48): no acontecimento em destaque quando há momento atual, na linha do anoitecer quando não há |

Duas decisões novas, deste plano:
- **A. Placas na forma reduzida, ou adiadas.** Precisa estar decidida antes do PR 1b. Recomendo a forma reduzida.
- **B. Sinal interno de proximidade a grandes cidades.** Precisa estar decidida antes de 2.3. Recomendo sim.

## Riscos desta estratégia

- **O destaque fica mais vazio** entre a onda 1 e o processo 2.3. É esperado, e nada está público.
- **Cada processo da onda 2 muda momentos do Arquivo.** As versões e a lista de revisão mostram o que mudou e por quê.
- **Um processo por vez alonga o calendário.** A interface da onda 3 corre ao lado para compensar.
