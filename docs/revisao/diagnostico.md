# Diagnóstico da fase 1 até a etapa 4

Revisão de 30/11/2026, antes da etapa 5. Nada no produto foi alterado. O funcionamento do sistema está explicado em [../como-funciona.md](../como-funciona.md). A ordem de trabalho foi revista depois, com escopo reduzido, em [plano.md](plano.md).

## Veredito

A base está certa e vale manter: captura crua antes do banco, código de domínio puro e testável, cada número com a base declarada, e uma identidade visual que já funciona no Momento, na Prancha e na reconstituição. O que não está pronto é a confiabilidade do que o Atlas afirma. Há números publicados errados (réplicas contadas ao longo de 18 anos), frases que o catálogo não sustenta, momentos que mudam depois de encerrados e revisões das fontes que nunca chegam. Na interface, os problemas são de acabamento e de caminho: durações como "16 h 60 min", título por cima da marca, Arquivo inalcançável no celular, e um caminho que deixa o globo de papel na tela Agora.

Minha recomendação é corrigir as 20 necessárias antes da etapa 5. A etapa 5 vai publicar imagens e pacotes de replay, e tudo o que estiver errado hoje vai junto.

## Como foi feita

- Três revisões independentes do código, em paralelo: método científico, motor e dados, site. Cada uma rodou scripts próprios sobre os dados reais, sem alterar o repositório.
- Uso da aplicação real como quem chega pela primeira vez, em 1440 × 900, 1366 × 768, 1280 × 640 e celular (390 × 844), passando por Agora, Momento, Prancha, reconstituição, Arquivo, `/momentos` e `/fichas`. As capturas estão em [capturas-2026-11-30](capturas-2026-11-30/).
- Leitura dos títulos e aberturas dos 50 momentos dos últimos 30 dias e de amostras do Arquivo, e dos textos completos de seis casos.
- Conferência: todo item abaixo foi reproduzido por mim, salvo onde está escrito "medido pelo revisor".

## Como ler

- **Necessária:** algo errado que o usuário vê ou que corrompe dados. Corrigir antes da etapa 5.
- **Recomendada:** melhora clara de qualidade, compreensão ou robustez.
- **Opcional:** vale a pena, mas pode esperar.
- **Impacto:** alto, médio ou baixo, para a confiança de quem lê.
- **Esforço:** pequeno (horas), médio (um dia), grande (mais de um dia).

---

## Correções necessárias

### Ciência e dados

**N1. O agrupamento junta anos de atividade num grupo só.** Impacto alto. Esforço médio.
- **Problema:** `cluster.ts:34-54` liga cada evento a qualquer outro dentro da janela, de forma encadeada. Isso não é a janela de Gardner e Knopoff, é um agrupamento por ligação simples.
- **Evidência:** o momento de Tōhoku 2011 vai de 08/02/2008 a 27/10/2026, com 5.197 eventos e 189 "anteriores". As "5.007 réplicas" do título vêm daí. No Arquivo, o maior grupo tem 9.699 eventos em 47 anos, e 110 dos 742 tremores de 7 ou mais ficam sem momento próprio (medido pelo revisor). Nos últimos 30 dias: Panamá, M5,2 com "408 réplicas" espalhadas por 173 km, 401 delas só do EMSC; Ruteng com 102 eventos começando 17,7 dias antes, além do limite de 14 dias.
- **Proposta:** janela clássica, sem encadeamento: pega os eventos do maior para o menor e remove os que caem na janela do principal. Para M ≥ 7,5, a distância segue o comprimento da ruptura (Wells e Coppersmith, 1994), porque a janela de 129 km para M9 não cobre uma ruptura de 500 km. Profundidade entra no critério.
- **Por quê:** é o método publicado. O encadeamento é conhecido por juntar demais em regiões ativas.

**N2. Contagens sem dizer a partir de que magnitude.** Impacto alto. Esforço pequeno.
- **Evidência:** "Tremor de 9,0 e 6 réplicas" (Kamchatka 1952) tem 6 porque antes de 1973 o catálogo só tem 6,5 ou mais. "39 réplicas" no mar de Bering são as de 2,5 ou mais que chegaram ao USGS e ao EMSC. Onde há rede local densa (Chile, México, Panamá, Indonésia) o EMSC traz muito mais tremores pequenos que na África, então as contagens não se comparam entre regiões.
- **Proposta:** contar réplicas acima de um piso fixo (M ≥ 4, ou o principal menos 2) num período fixo, e dizer o piso no texto: "39 réplicas de magnitude 2,5 ou mais até agora". No Arquivo antes de 1973: "6 réplicas de magnitude 6,5 ou mais no catálogo". Tirar a contagem do título (ver R3).

**N3. O raio de percepção se contradiz, e a população está inflada.** Impacto alto. Esforço médio.
- **Contradição:** a soma usa o raio descontado da profundidade (`context.ts:83-84`), mas o texto cita o raio cheio. Para um M6,0 a 348 km de profundidade perto de Shima, o texto diz que nenhuma cidade fica a até 158 km, e ao mesmo tempo diz que o epicentro está a 64 km de Shima, que tem 47,8 mil habitantes (medido pelo revisor). Um M5,3 a 126 km de profundidade em Vrancea fica com população zero, embora tenha 424 relatos de quem sentiu e Bucareste esteja a 142 km.
- **População inflada:** o GeoNames lista bairros e distritos além das cidades. Num raio de 20 km, Bucareste soma 3,8 milhões (a cidade mais seis "Sector"), São Paulo 25,2 milhões e Tóquio 24 milhões.
- **Proposta:** regenerar o arquivo de cidades sem as entradas de bairro (código PPLX do GeoNames), e escrever a distância de fato usada. A solução melhor está em R10.

**N4. Placas descritas sem olhar a profundidade.** Impacto médio. Esforço pequeno.
- **Evidência:** o enxame de San Antonio de los Cobres, a 175 km de profundidade, sai como "no interior da placa Sul-Americana". Junín (125 km) e Kamchatka (191 km) também. Um M6,5 a 598 km perto de Vanuatu sai como "numa dorsal oceânica, onde se forma fundo de mar novo" (medido pelo revisor).
- **Proposta:** a partir de 70 km de profundidade, dizer que o tremor aconteceu dentro de uma placa que afundou no manto, sem citar a fronteira da superfície. Preferir uma fronteira de subducção quando houver uma a até 300 km.
- **Por quê:** tremores intermediários e profundos acontecem quase todos dentro de placas em subducção.

**N5. Frases de histórico que o catálogo não sustenta.** Impacto alto. Esforço pequeno.
- **Abaixo de 4,5:** o catálogo só tem 4,5 ou mais, mas tremores de 4,0 a 4,4 recebem "o último tão forte quanto este".
- **Completude:** de 1973 a 1989 o catálogo mundial não está completo em 4,5. Entre 1973 e 1979 há 2,3 vezes menos tremores de 4,5 ou mais por ano do que entre 2010 e 2019. Antes de 1973, a faixa de 6,5 a 6,9 tem entre 50% e 80% dos tremores (medido pelo revisor).
- **Busca que termina antes da hora:** a busca vai até o início do grupo, não até o tremor (`describe.ts:139`). Para Tōhoku, o detalhe diz "de 1900 até 8 de fevereiro de 2008".
- **Proposta:**
  - abaixo de 4,5, dizer "o último de 4,5 ou mais";
  - "desde 1973" só para limiares de 5 ou mais, e "desde 2000" para 4,5;
  - "desde 1900" só para 7 ou mais;
  - "o mais forte" só com margem de 0,3 sobre o recorde anterior, senão "um dos mais fortes";
  - buscar até o instante do tremor principal.

**N6. População de hoje em acontecimentos antigos.** Impacto médio. Esforço pequeno.
- **Evidência:** São Francisco, 1906: "Cerca de 14 milhões de pessoas moram a até 500 km do epicentro." Em 1906 a região tinha perto de um milhão.
- **Proposta:** no Arquivo, "Hoje, cerca de 14 milhões de pessoas moram...", e no detalhe a data dos dados ("população do GeoNames, versão de novembro de 2026"). No ao vivo, a data dos dados também aparece no detalhe.

### Texto e tempo

**N7. Durações mal arredondadas.** Impacto alto, porque aparece na primeira tela. Esforço pequeno.
- **Evidência:** "HÁ 16 H 60 MIN" no fim da reconstituição (captura 06), "HÁ 65 H 59 MIN" num enxame de três dias atrás (captura 08). A função `ago` em `estudo/format.ts:18-25` arredonda horas para baixo e minutos para o mais perto, e não tem dias. No Arquivo, momentos de 2025 sairiam "há 3500 h". A `duration` do domínio (`format.ts:20-31`) pode dar "1 horas" e "0 h 60 min".
- **Proposta:** arredondar o total de minutos primeiro, depois dividir. Acima de 48 horas, dias. Acima de 30 dias, a data com o ano. No texto corrido, "1 hora e 34 minutos", não "1 h 34 min".

**N8. Quatro relógios sem vocabulário comum.** Impacto médio. Esforço médio.
- **Evidência:**
  - A abertura diz "15h07 pela hora solar". Não é hora solar: é um fuso teórico de 15 graus (`light.ts:39-42`), que pode errar a hora solar em até meia hora. A sonda do globo diz "pelo Sol" com a longitude exata, então o mesmo lugar mostra duas horas "solares" diferentes.
  - No alto da tela, UTC e "no seu horário". No eixo, "horas do seu fuso" num momento ao vivo e o relógio do lugar num momento do Arquivo. No celular, a legenda do eixo some e não há como saber qual relógio é.
  - A data do cartão e das listas sai em UTC, e a da abertura no fuso do lugar. Para tremores na Ásia à noite em UTC, as duas mostram dias diferentes.
  - "Neste dia" usa o dia do usuário na tela e o dia UTC no motor.
  - Na reconstituição, o cartão diz "há 17 h 11 min" (do tremor até agora) e o canto diz "há 16 h 60 min" (do relógio da cena até agora), ao mesmo tempo.
- **Proposta:** quatro termos fixos e nada mais: "hora local" (com o fuso da cidade no detalhe), "hora do fuso" no mar (fuso teórico, explicado no detalhe), "no seu horário" e "UTC". Data sempre no fuso do lugar. Um único "há" por tela. A legenda do eixo vira parte da bandeira no celular.

### Motor

**N9. Momentos mudam depois de encerrados.** Impacto alto. Esforço pequeno.
- **Evidência:** a detecção refaz 37 dias a cada 5 minutos e a reconciliação herda o identificador. Simulando dez dias à frente, a sequência `usgs:us7000tujf` de 410 eventos vira um enxame de 358 com outro tremor principal e o mesmo identificador. Trinta dias à frente, uma sequência de 284 vira enxame de 34. São de 9 a 12 momentos alterados a cada passo (reproduzido com o script do revisor).
- **Proposta:** congelar momentos sem atividade há mais de 3 dias, e não salvar grupos que tocam o início da janela.

**N10. A reconciliação pode repetir identificadores e deixar órfãos.** Impacto alto. Esforço médio.
- **Evidência:** num caso de divisão, `reconcile` devolve `['usgs:Y', 'usgs:Y']`. O `insert ... on conflict` do Postgres falha com isso, e a detecção passaria a falhar a cada 5 minutos enquanto esses eventos estiverem na janela. Quando dois notáveis se fundem numa sequência, o antigo continua no destaque, e o mesmo tremor aparece duas vezes. Momentos que não são reencontrados ficam com o estágio antigo para sempre (reproduzido com o script do revisor).
- **Proposta:** preferir o momento cujo tremor principal está no grupo, dar identificador novo quando houver colisão, e aposentar os não reencontrados com um estágio "substituído" e a referência de quem os substituiu.

**N11. Revisões depois de 24 horas nunca chegam.** Impacto alto. Esforço pequeno.
- **Evidência:** os feeds só cobrem o último dia (`endpoints.ts:16-21`). No mês de teste, 254 de 428 tremores de 4,5 ou mais do USGS (59%) foram revisados depois de 24 horas (medido pelo revisor). Momentos só do USGS ficam "ainda preliminar" para sempre, e o estágio "revisado" quase nunca acontece.
- **Proposta:** um endereço a mais da mesma fonte, a cada 1 a 3 horas: a consulta FDSN do USGS com `updatedafter` e `minmagnitude=2.5`. Não é fonte nova nem dependência nova.

**N12. Texto em cache velho, e Arquivo sobreposto ao ao vivo.** Impacto médio. Esforço médio.
- **Cache:** a chave é revisão, estágio e ano (`detection.ts:100-117`). A revisão não muda quando mudam a revisão da fonte, a profundidade, os relatos ou as fontes, então "ainda preliminar" e o número de relatos ficam congelados.
- **Sobreposição:** o Arquivo vai até 28/11 e o ao vivo começa em 31/10. Há 30 momentos duplicados (o M6,1 de 06/11 existe como `a-202611061039` e como `usgs:us7000twg9`). Kamchatka 2025 ficou "em andamento" no Arquivo e o texto diz "Até agora foram registradas 1.879 réplicas".
- **Proposta:** gerar e gravar a descrição quando a detecção salva o momento, com versão. Isso tira o cache, tira a consulta por linha em `/now` e `/moments`, e dá à etapa 5 uma versão fixa para imagens e pacotes. Cortar o Arquivo no início do ao vivo e encerrar todos os momentos do Arquivo.

**N13. O coletor não se recupera de falha de banco.** Impacto médio. Esforço médio.
- **Evidência:** se o banco falha, a captura fica no disco e nunca é aplicada, e `verify` falha até alguém rodar `rebuild` (`collect.ts:35-44`). No desligamento, buscas em andamento terminam depois de o banco fechar. O pool do `pg` não tem tratador de erro (`db.ts:10-12`), e um reinício do Postgres derruba o processo.
- **Proposta:** tratador de erro no pool com tempo limite de conexão e de consulta; capturas que falharam ficam numa fila e são reaplicadas na ordem; desligamento espera as buscas e a detecção.

### Site

**N14. Trocas de cena sem controle.** Impacto alto. Esforço médio.
- **Evidência:** na Prancha, o botão "voltar para agora" do canto continua focável atrás da folha. Ao usá-lo, a tela vai para Agora mas o globo fica de papel (captura 04). `goHome` não desfaz o tratamento. Além disso, as trocas não sabem qual pedido é o mais recente: clicar no momento A e depois no B pode terminar em A, e um momento que chega atrasado substitui o Arquivo já aberto (`Vigilia.tsx:203-282`).
- **Proposta:** um contador de pedidos. Cada troca confere, depois de cada espera, se ainda é a última. Toda saída da Prancha desfaz o tratamento. Controles escondidos ficam `inert`.

**N15. Layout que quebra em telas comuns.** Impacto alto. Esforço médio.
- **Título sobre a marca:** em 1280 × 640, um título de três linhas com os fatos sobe até a marca Atlas (captura 08). O cartão cresce para cima sem limite.
- **Arquivo no celular:** abaixo de 760 px de largura, a coluna da direita some, e com ela o único botão "Abrir o arquivo". Não há caminho para o Arquivo no celular (captura 10).
- **Lista do Arquivo:** em 1280 × 640 a lista mostra um item só (captura 09). Em 1440 × 900, cinco itens numa caixa estreita com a barra de rolagem padrão.
- **Proposta:** limite de altura do cartão, com os fatos saindo primeiro quando falta espaço; uma linha compacta com momentos e Arquivo no celular; painel do Arquivo que rola inteiro quando a altura é pequena. A forma do Arquivo está em R13.

**N16. Momento ao vivo com mais de 24 horas mostra o globo vazio.** Impacto médio. Esforço pequeno.
- **Evidência:** o enxame de 119 tremores na Argentina aparece com um único anel (captura 08). A tela escolhe os tremores do momento por `page.archive` (`Vigilia.tsx:192`) e o eixo por outra regra (`565`). Para momentos de dias atrás, os eventos ao vivo ficam "no futuro" do relógio e são desenhados transparentes.
- **Proposta:** a mesma regra nos dois lugares: momento do Arquivo ou com mais de um dia mostra os próprios eventos.

**N17. Erro de hidratação em produção.** Impacto médio. Esforço pequeno.
- **Evidência:** o fuso do usuário é lido no carregamento do módulo (`Vigilia.tsx:43`). O servidor na Vercel roda em UTC e o navegador no Brasil, então o HTML do servidor e o do navegador diferem em todo carregamento. Em desenvolvimento não aparece porque os dois estão no mesmo fuso.
- **Proposta:** só desenhar o que depende do fuso depois de montar no navegador.

**N18. O rótulo "Estação Espacial" flutua sem o ponto.** Impacto baixo. Esforço pequeno.
- **Evidência:** o ponto some quando os elementos orbitais têm mais de 14 dias (`engine.ts:317`), mas o rótulo não (`Vigilia.tsx:408`). A partir de 14/12 o rótulo aparece sobre o nada, e numa reconstituição do Arquivo o rótulo vai para uma posição extrapolada, o que fere a D16.
- **Proposta:** o rótulo segue a mesma regra do ponto.

**N19. Duas frases erradas na reconstituição.** Impacto médio. Esforço pequeno.
- "A frente da onda P já passou de um terço da volta ao planeta" aos 70 graus. Setenta graus são 19% da volta. Correto: "já percorreu mais de um terço do caminho até o outro lado do planeta".
- "A essa distância ninguém sente" é falso para M7,5 ou mais, que é sentido a mil quilômetros.

**N20. Foco do teclado invisível nos eixos.** Impacto médio. Esforço pequeno.
- Os dois eixos têm `outline: none` sem estilo de foco (`estudo.css:497`, `vigilia.css:116`). Quem usa teclado não vê onde está.

---

## A média de 1,3 momentos por dia

A pergunta era se os critérios estão restritivos demais. A resposta é que eles deixam de fora o tipo errado de tremor, e não que cortam demais em geral.

**O funil no mês de teste** (medido pelo revisor):
- 18.001 eventos, dos quais 156 de magnitude 5 ou mais e 14 de 6 ou mais.
- 91 dos 156 de magnitude 5 ou mais caem só porque o período de retorno local é menor que 5 anos e o critério de gente perto nunca é atingido.
- 50 momentos, 40 no destaque. 8 saem pela pontuação mínima e 2 pelo teto diário.
- O critério "perto de muita gente" exige 500 mil pessoas a até 28 km para um M4,5, ou a até 50 km para um M5. Só 7 momentos no mês o atingem.

**O que fica de fora e não devia** (conferido por mim):

| Tremor | Magnitude | Impacto observado | Por que ficou fora |
|---|---|---|---|
| Pinnacles, Califórnia, 20/11 | 4,98 | 3.780 relatos, significância 1.002 | 254 mil pessoas no raio, abaixo de 500 mil; não é raro |
| Lea Hill, perto de Seattle, 21/11 | 3,4 | 2.081 relatos | Abaixo de 4 |
| Point MacKenzie, perto de Anchorage, 28/11 e 24/11 | 4,0 e 4,2 | 1.129 e 891 relatos | Não é raro nem perto de 500 mil |
| Vrancea, Romênia, 18/11 | 5,3 | 424 relatos | População zerada pela profundidade (N3) |
| Ürümqi, China, 22/11 | 5,0 | Cidade de 4 milhões a 52 km | Raio de 50 km |

**E o que entra com pouco interesse:** tremores "raros" em dorsais remotas que ninguém sentiu (Galápagos M5,2, meio do Atlântico M5,8, Pacífico-Antártica M6,0).

A proposta está em R6.

---

## Melhorias recomendadas

### Conteúdo

**R1. Nome do lugar no mar.** Impacto alto. Esforço médio.
- **Evidência:** 14 dos 50 títulos terminam em "no Oceano Pacífico" e 27 usam só o nome de um mar. Tōhoku 2011, Kamchatka 2025 e Kamchatka 1952 são todos "no Oceano Pacífico". Sumatra 2004 é "no Oceano Índico".
- **Proposta:** usar a região Flinn-Engdahl, que o EMSC já manda e o Atlas já guarda, com uma tabela de tradução curada para as regiões que aparecem ("Ilhas Kermadec", "costa leste de Honshu, Japão"). Quando houver cidade grande a até 300 km, "na costa de X". O nome do oceano fica como último recurso.

**R2. Cidade de referência.** Impacto alto. Esforço pequeno.
- **Evidência:** São Francisco 1906 sai "perto de Parkside", um bairro. O Alasca 1964 sai "a 128 km de Eagle River", não de Anchorage. Maule 2010 sai "perto de Coelemu", não de Concepción. Um M5 na região de Los Angeles sai "perto de Manhattan Beach".
- **Proposta:** a maior cidade num raio proporcional à magnitude, sem as entradas de bairro (N3). A mais próxima fica como detalhe ("o epicentro fica 6 km a oeste de...").

**R3. Títulos menos mecânicos.** Impacto alto. Esforço médio.
- **Evidência:** 48 dos 50 títulos começam com "Tremor de..." ou "N tremores sem um principal...". A magnitude está sempre no título, e o lugar se repete na linha de cima.
- **Proposta:** um fato principal por título, escolhido pelo motivo do momento, e o lugar como protagonista. A magnitude e a contagem vão para os números do cartão. Exemplos, todos a partir dos fatos que já existem:
  - forte: "Um tremor forte ao largo de Kamchatka" (no lugar de "Tremor de magnitude 6,7 a 63 km de Yelizovo, Rússia")
  - raro: "Raro no sul do Congo: o primeiro desse tamanho em décadas" (quando o histórico sustenta)
  - perto de gente: "Sentido em São José e Fresno" (quando houver relatos)
  - sequência: "Mar de Bering: um tremor de 7,4 e as réplicas que vieram depois"
  - enxame: "Dezessete dias de tremores seguidos no norte da Argentina"
- Antes de consolidar, trago uma rodada com 20 títulos reais reescritos pela regra, para você aprovar o tom.

**R4. Aberturas variadas.** Impacto médio. Esforço pequeno.
- **Evidência:** toda abertura fala da luz do Sol. "Era dia, com o Sol a 77° de altura" não diz muito.
- **Proposta:** uma ordem de prioridade: amanhecer ou anoitecer perto do tremor, madrugada numa cidade grande, relatos de quem sentiu, profundidade incomum. A luz fica quando é o fato mais interessante.

**R5. Acabamento do texto.** Impacto médio. Esforço pequeno.
- Número e unidade se separam na quebra de linha: "128 / km", "500 / km". Usar espaço inseparável.
- Frases que começam com número: "12 pessoas contaram...", "2 dias antes...". E "1 pessoas" é possível.
- O fato "altura do Sol" guarda 36° para uma noite em que o Sol estava 36° abaixo do horizonte. Ainda não aparece na tela, mas vai aparecer numa imagem da etapa 5.
- "O tremor principal liberou cerca de 4,0 vezes a energia" com decimal num "cerca de".
- A linha de cima no celular quebra com um "·" solto no começo (captura 12).

### Ciência

**R6. Critérios de destaque com impacto observado.** Impacto alto. Esforço médio.
- **Proposta:** acrescentar motivos que usam o que as fontes já trazem:
  - significância do USGS de 600 ou mais, que é o limiar que o próprio USGS usa para "significativo";
  - relatos de quem sentiu acima de um número fixo (por exemplo 500);
  - alerta PAGER amarelo ou mais.
- Exigir, para "raro", magnitude 6 ou alguém no raio, para tirar as dorsais remotas.
- Uma regra para o Brasil pela intensidade prevista em cidades brasileiras, depois de R10.
- **Por quê:** são observações de impacto, não um ajuste para chegar a uma quantidade. O indicador de tsunami não serve para isso: no mês de teste ele aparece em tremores de 4 a 5 na Califórnia e no Alasca.

**R7. Raridade mais robusta.** Impacto médio. Esforço pequeno.
- **Evidência:** o período de retorno muda de 2 a 4 vezes conforme a faixa de magnitude e o período usados. Tual M6,6 fica com 9,7 anos pela faixa de 6,5 e 3,3 anos pela taxa de 4,5. Sem nenhum evento por perto, o número vem só do prior, e a lista de revisão imprime "429 anos" (medido pelo revisor).
- **Proposta:** ancorar numa magnitude completa (5 ou mais desde 1973, ou 4,5 desde 2000), testar "raro" pelo limite inferior de confiança, e escrever "nenhum registro" quando a contagem é zero.

**R8. Enxame só para tremores rasos e com fundo sem réplicas.** Impacto médio. Esforço médio.
- **Evidência:** o "enxame" de 119 tremores na Argentina está a 175 a 250 km de profundidade, 111 deles só do EMSC. É a atividade normal da placa em subducção sob a região.
- **Proposta:** só tremores rasos (até 40 km), taxa de fundo calculada sobre um catálogo sem réplicas, e comparação com o número de réplicas que o maior tremor explicaria.

**R9. Fusão por tipo de magnitude.** Impacto médio. Esforço pequeno.
- **Evidência:** dos 36 quase pares de 4 ou mais que não se juntaram, 29 falham só na diferença de magnitude. Costuma ser mb do USGS contra ML de rede local, com 0 s e 0 km de diferença. O USGS também tem duplicatas próprias (redes regional e nacional), e o campo `ids`, que diz isso, não é usado (medido pelo revisor).
- **Proposta:** aceitar o par com até 10 s e 40 km e tolerância de magnitude conforme o tipo; usar `ids` para juntar duplicatas do USGS.

**R10. Raio de percepção por uma equação de intensidade.** Impacto alto. Esforço grande.
- **Problema:** 10^(0,5·M − 0,8) cresce rápido demais com a magnitude e fica perto da intensidade IV só em M5. Em crosta estável, como no Brasil, um M5 é sentido a centenas de quilômetros.
- **Proposta:** uma equação de intensidade publicada por tipo de região (crosta ativa, crátons, tremores dentro da placa em subducção), com a distância ao hipocentro, e "pessoas sob intensidade IV ou mais".
- **Decisão sua:** para a população, a camada GHS-POP (Comissão Europeia, CC BY 4.0, grade de 1 km, com anos desde 1975) resolveria também N3 e N6 de vez. É fonte nova, então fica para você aprovar.

**R11. Ondas com profundidade.** Impacto médio. Esforço médio.
- **Evidência:** comparada ao iasp91, a onda P fica a até 3 s e a S erra até 10 s. Para uma fonte a 600 km, a P chega de 50 a 67 s antes do que a tabela diz. Houve tremores a 535 e 598 km neste mês (medido pelo revisor).
- **Proposta:** tabelas do iasp91 ou do ak135 para algumas profundidades, guardadas como fixture. Mantém a base "aproximada", mas com origem citável.
- **Correção em 30/11:** a primeira versão deste item propunha baixar as tabelas pelo serviço de tempos de percurso da EarthScope. Esse serviço foi aposentado, como [../fase-1.md](../fase-1.md) registra desde 29/11. A origem das tabelas fica para a etapa 5 ([plano.md](plano.md)).

### Interface e experiência

**R12. Elementos gráficos sem explicação.** Impacto alto. Esforço médio.
- **Órbita da Estação:** a linha cruza o globo e passa por trás do título na abertura (captura 01). O rótulo fica escondido atrás do eixo. No Momento e no Arquivo ela não tem relação com o que se vê.
- **Emenda no antimeridiano:** uma linha escura reta atravessa o globo a 180 graus (capturas 02 e 11). É uma emenda das imagens, não um dado.
- **Faixa azul no terminador:** um véu azul entre −15 e −1,5 graus de altura do Sol (`night-layer.ts:141-147`). De longe vira uma faixa azul uniforme, que parece defeito (captura 07). O sistema de identidade diz que não há faixa colorida no terminador.
- **Estações na reconstituição:** os pontos que acendem são estações sismológicas, mas nada diz isso no globo.
- **Marcas sem legenda:** os numerais I, II, o "∗" do Arquivo, os pares de traços de base antes de cada parágrafo da Prancha, a cor cinza e a cor sódio no eixo das décadas, o disco escuro em volta de um momento do Arquivo.
- **Proposta:**
  - órbita só em Agora, com o rótulo junto da linha e sem passar por baixo do texto;
  - corrigir a emenda;
  - tirar ou estreitar o véu azul, com uma captura antes e depois para você escolher;
  - rótulo "estações que já registraram" na reconstituição;
  - um "Como ler" curto, aberto por um botão discreto, com as marcas de base, os numerais e as cores.

**R13. O Arquivo.** Impacto alto. Esforço médio.
- **Problemas:**
  - três fileiras de botões sem nome (o que mostrar, magnitude, tipo);
  - "Notáveis", "Sequências" e "Enxames" sem explicação;
  - a lista estreita com a barra padrão;
  - "Voltar para agora" centralizado num painel alinhado à esquerda;
  - o eixo das décadas é um código de barras denso sem explicação do cinza e do sódio;
  - o globo fica de frente para o Atlântico enquanto a lista dos maiores está quase toda no Pacífico.
- **Proposta:**
  - filtros com rótulo e uma linha só;
  - lista mais alta com barra fina na identidade;
  - passar o cursor num item gira o globo e acende o ponto;
  - eixo das décadas com uma legenda de uma linha e a faixa anterior a 1973 explicada no próprio eixo.
- Trago capturas de uma proposta antes de implementar.

**R14. A primeira impressão em Agora.** Impacto alto. Esforço médio.
- **Evidência:** o globo fica escuro e sem aviso por cerca de 10 s no carregamento. Depois, o cartão fala do mar de Bering enquanto a imagem mostra a linha do anoitecer sobre o Atlântico, sem nenhum tremor à vista (captura 01). Os 188 tremores das últimas 27 horas só aparecem no eixo.
- **Proposta:** manter a abertura sobre o anoitecer, que é uma decisão tomada, e acrescentar duas coisas: um estado de carregamento calmo e uma marca na borda do globo que aponta para o momento principal quando ele está fora de vista. A opção de abrir sobre o momento quando ele tem menos de 6 horas fica para você decidir.

**R15. Erros visíveis e endereço sincronizado.** Impacto médio. Esforço pequeno.
- **Evidência:**
  - um endereço `?momento=` inválido não faz nada;
  - falha do Arquivo aparece como "Nenhum momento com esses filtros";
  - o erro cru, em inglês, chega à tela;
  - perda do contexto WebGL não é tratada;
  - o globo espera `/now` antes de começar, até 20 s;
  - o endereço não muda quando se abre um momento, então recarregar e voltar não funcionam.
- **Proposta:** uma mensagem curta por caso, o globo começa sem esperar `/now`, e o endereço acompanha o momento aberto. A etapa 5 depende disso para compartilhar.

**R16. Acessibilidade.** Impacto médio. Esforço médio.
- **Proposta:**
  - movimento reduzido também corta voos, deriva e a entrada da folha;
  - o foco vai para o título do cartão ou da folha a cada troca, e volta ao botão de origem ao fechar;
  - pinos com nome;
  - pinos escondidos fora da ordem de tabulação;
  - botões dos momentos fora do `role="slider"`;
  - botões de filtro com 32 px ou mais;
  - fechar a Prancha no celular sem rolar até o fim;
  - o canvas com nome em português.
- "Voltar para a vigília" usa o nome interno: trocar por "Voltar ao globo".

**R17. Celular.** Impacto médio. Esforço médio.
- **Proposta:** linha compacta de momentos e Arquivo (N15); fatos do cartão num formato curto; bandeira do eixo que não sai da tela ("17:20 ·" cortado); "15h" e "AGORA" sem colisão; margens com `safe-area-inset`; recentrar o globo ao girar o aparelho.

**R18. Desempenho do React.** Impacto médio. Esforço médio.
- **Evidência:** a árvore inteira, com a Prancha, é redesenhada a cada 200 ms pelo relógio, e até 22 vezes por segundo com a sonda. A sonda usa `backdrop-filter` sobre um canvas que muda a cada quadro. Os anéis da onda são refeitos a cada quadro, mesmo parados.
- **Proposta:** o relógio só atualiza o canto e a bandeira; sonda imperativa; anéis em cache por grau. Uma medição `?fps=agora` com o cursor sobre o globo, antes e depois, na sonda de 10 s do Safari.

### Motor e código

**R19. Prova e concorrência.** Impacto médio. Esforço pequeno.
- `verify` confere só o catálogo atual. Deve conferir também as revisões e a lista de capturas.
- Nada impede dois comandos de escrita ao mesmo tempo: `report` sem `--source=fixtures` grava momentos, e `rebuild` apaga os momentos.
- **Proposta:** trava por comando no Postgres (`pg_try_advisory_lock`), `report` só de leitura, e `rebuild` sem tocar nos momentos.

**R20. API.** Impacto médio. Esforço pequeno.
- **Erros 500:** `limit=12.5`, `hours=1.5` e um `%` malformado dão erro 500.
- **Cache:** `/now` recarrega 27 horas de observações a cada visitante por minuto. `/archive/points` tem 585 KB a 2,6 MB sem cache.
- **Proposta:** inteiros truncados e 400 para entrada ruim; `/now` com cache de 30 s; `/archive/points` versionado e cacheável; segredo compartilhado entre o site e o motor antes do deploy.

**R21. Organização do código.** Impacto médio. Esforço médio.
- **Problema:** a tela do produto importa o protótipo (`estudo/director.ts`, `format.ts`, `Chrome.tsx`, `LightAxis.tsx`, `estudo.css`). 173 das 389 linhas não triviais de `Vigilia.tsx` existem iguais em `Estudo.tsx`.
- **Duplicações:** há duas funções `ago` com regras diferentes. Os tipos de resposta do motor estão definidos três vezes e já divergem. Há dois `BasisMark`.
- **Proposta:** mover essas peças para `src/vigilia` e fazer o estudo importar de lá. Os tipos de resposta vão para `packages/domain`. Um módulo de palavras só.

**R22. Testes que faltam.** Impacto médio. Esforço médio.
- **Formatadores:** `ago`, `duration` e relógios em fusos diferentes. Teriam pegado N7.
- **Eixo:** a montagem do eixo como função pura.
- **Trocas de cena:** "o último pedido vence".
- **Proxy:** a lista de rotas permitidas.
- **Reconciliação:** divisão, fusão, empate, órfão e borda da janela.
- **Banco:** um teste com banco para identificadores repetidos e para a ingestão comparada à reconstrução.
- **API:** validação de parâmetros.
- **Cache:** invalidação da descrição.

**R23. Preparação da etapa 5.** Impacto médio. Esforço pequeno.
- Identificadores do Arquivo com sufixo determinístico (hoje dependem da ordem; 24 casos).
- A descrição gravada com versão (N12) serve de base para imagem e pacote de replay.

---

## Sugestões opcionais

- **O1. Nomes consagrados.** Uma lista curada e declarada de cerca de 40 grandes terremotos com o nome conhecido: Valdivia 1960, Grande Terremoto do Alasca 1964, Tōhoku 2011, Sumatra-Andamã 2004, São Francisco 1906. Impacto alto no Arquivo, esforço pequeno.
- **O2. "Antes, nesta área" na Prancha.** Três momentos do Arquivo perto do atual, com link. Usa a busca por lugar que já existe.
- **O3. Ícones dos tipos de momento.** Continua em aberto no sistema de identidade.
- **O4. Fontes a considerar mais tarde:**
  - boletim sísmico brasileiro (RSBR) para o Brasil, onde o catálogo do USGS é ralo;
  - Slab2 para descrever tremores dentro da placa;
  - HYDE para população antes de 1975.
  - Os quatro tremores brasileiros do mês (M2,7 a 3,4, só do EMSC, profundidade 0) precisam ser conferidos: podem ser explosões em pedreiras.
- **O5. Fixar a versão do Node,** para que nomes de países e fusos históricos não mudem com o ICU.
- **O6. Reconstrução mais rápida:** `applyBatch` copia o catálogo inteiro a cada captura, cerca de 2,7 ms com 50 mil entradas. Um ano de reconstrução levaria horas.
- **O7. Energia entre tipos de magnitude:** marcar a razão de energia como aproximada quando o principal e a réplica têm tipos diferentes.
- **O8. Pequenos detalhes:**
  - o ano final do eixo das décadas está fixo em 2027;
  - uma pinça no Arquivo escolhe um lugar sem querer;
  - arrastar o globo na reconstituição congela uma onda pela metade;
  - os temporizadores de troca de tratamento não são limpos.

---

## O que está bom e deve ficar

- Capturas cruas, reconstrução e `verify`. É raro um projeto deste tamanho conseguir provar que o banco bate com o que as fontes mandaram.
- Código de domínio puro, com casos de referência conhecidos nos testes.
- A regra de que todo número do texto existe nos fatos, verificada por teste.
- As notas honestas: "o indicador não quer dizer que houve tsunami", "de 1900 a 1972 o catálogo só tem 6,5 ou mais".
- Momento, Prancha e reconstituição já têm qualidade de produto na imagem. O voo até o momento e a passagem da fotografia para a página funcionam bem.
- Sequência e enxame estão bem explicados no texto ("Nenhum se destaca dos outros. Por isso o conjunto é chamado de enxame").

---

## Decisões que dependem de você

1. **Agrupamento clássico e piso fixo de réplicas** (N1, N2). Muda as contagens e alguns tipos de momento em todo o Arquivo. Recomendo sim.
2. **Endereço de atualização do USGS** (N11). Mesma fonte, uma consulta a mais a cada 1 a 3 horas. Recomendo sim.
3. **Critérios de impacto observado** (R6): significância, relatos e PAGER. Recomendo sim.
4. **Descrição gravada na detecção** (N12). Muda onde o texto é gerado, sem dependência nova. Recomendo sim.
5. **GHS-POP** (R10), fonte nova de população. Recomendo aprovar, mas pode esperar a onda 3.
6. **Tabelas de ondas com profundidade** (R11), guardadas como fixture. A origem fica para a etapa 5.
7. **Abertura em Agora** (R14): só a marca na borda, ou também abrir sobre o momento quando ele é recente.

## Ordem proposta

1. **Onda 1, correções sem decisão nova:** N7, N8, N14 a N20 no site; N9, N10, N12 (só o corte do Arquivo), N13, R19 e R20 no motor; N4, N5, N6 no texto. Testes de R22 junto com cada correção.
2. **Onda 2, método, depois das decisões 1 a 4:** N1, N2, N3, N11, N12 completo, R6 a R9.
3. **Onda 3, conteúdo e interface, com proposta visual antes:** R1 a R5, R12 a R18, R21 e R23, mais R10 e R11 se aprovados.

Cada onda termina com a lista de revisão refeita (`pnpm engine report --source=fixtures`), a sonda de 10 s no Safari e capturas antes e depois.
