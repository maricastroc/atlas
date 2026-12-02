# Registro de decisões

Cada entrada diz o que foi decidido, por quê, e o que faria a decisão mudar. As decisões de produto e de stack anteriores ao código estão na proposta e nas regras de trabalho do projeto, que ficam fora do repositório.

## 2026-11-29 · Fase 0

### D0. Motor do globo: MapLibre GL JS 6 com deck.gl 9.4

- **Decisão:** aceita em 29/11/2026, com base no relatório em [fase-0.md](fase-0.md).
- **Por quê:** empate a 60 Hz, mais folga no Chrome, menos memória de GPU, menos JavaScript, e o único caminho que chegou ao visual da proposta.
- **Safari:** a primeira medição deu de 23 a 33 qps. A causa era a interface, não o motor (D15). Depois da correção, 58 qps no Safari do Mac.
- **Muda se:** o MapLibre não chegar a 30 qps num iPhone intermediário.

### D1. Monorepo com pnpm e catálogo de versões

- **Decisão:** `pnpm` workspaces com `apps/web` e `packages/core`. Versões exatas no catálogo do `pnpm-workspace.yaml`.
- **Por quê:** cada pacote só enxerga as próprias dependências, e o deck.gl e o MapLibre lançam várias versões por mês. O catálogo fixa as duas num lugar só.
- **Muda se:** o número de pacotes crescer a ponto de precisar de cache de tarefas (Turborepo).

### D2. Núcleo em TypeScript puro, sem etapa de build

- **Decisão:** `@atlas/core` exporta `src/index.ts` direto. O Next o transpila (`transpilePackages`). Os testes usam o executor nativo do Node 22 (`node --test`), que já lê TypeScript.
- **Por quê:** zero dependência de teste, e o mesmo código roda no navegador, nos testes e, na fase 1, no motor.
- **Muda se:** o motor exigir um pacote publicado ou uma versão do Node sem remoção de tipos.

### D3. Relógio único e quadro sincronizado

- **Decisão:** um relógio (`createClock`) é a única fonte de tempo. A cada quadro, `computeFrame(t)` calcula o Sol, a Estação Espacial e a janela de terremotos para o mesmo instante, e os dois motores recebem o mesmo quadro.
- **Por quê:** é a base do eixo do tempo e do replay. Os testes garantem que nada fica para trás quando o tempo é arrastado.

### D4. Dia e noite calculados no núcleo, desenhados por shader próprio

- **Decisão:** posição do Sol pelo algoritmo de baixa precisão de Vallado (`satellite.js`, 0,01°), conferida em teste contra o algoritmo do NOAA de 1990 a 2045 e contra equinócios, solstícios e equação do tempo publicados pelo USNO. O escurecimento usa uma tabela de iluminância típica de céu limpo por altura do Sol (cerca de 400 lux no pôr do sol, 3 lux no fim do crepúsculo civil, 0,008 lux no fim do náutico) e escurece proporcionalmente ao logaritmo, que é como o olho percebe.
- **Por quê:** o MapLibre não tem dia e noite. O Cesium tem, mas usa iluminação difusa (lei do cosseno), que escurece a paisagem bem antes do pôr do sol.
- **Atenção:** os valores de iluminância são ordens de grandeza para céu limpo, não fotometria. Servem para a transição parecer certa, não para medir.

### D5. Ocultar o lado de trás do globo com uma camada só de profundidade

- **Decisão:** a camada de noite é desenhada duas vezes: uma visível, na superfície, e outra só no buffer de profundidade, 20 km abaixo, para esconder trilhas e pontos do hemisfério de trás. Todas as camadas do deck.gl ficam no mesmo grupo do MapLibre (`beforeId` da primeira camada de rótulos).
- **Por quê:** o deck.gl não oculta sozinho o que está atrás do globo, e o MapLibre dá a cada grupo de camadas uma faixa própria do buffer de profundidade.

### D6. Quatro tipos de dado, sempre à vista

- **Decisão:** toda camada leva uma proveniência: real (medido e recebido agora), histórico (medido e guardado), calculado ou previsto (saída de modelo; vira "previsto" quando o instante está no futuro) e sintético (inventado para teste). A legenda mostra o tipo, a fonte e a idade do dado.
- **Por quê:** é a promessa de transparência da proposta. A Estação Espacial, por exemplo, é sempre calculada a partir de elementos orbitais com data, nunca uma posição medida.

### D7. Gravação de medições só no ambiente local

- **Decisão:** `POST /api/bench` só grava com `ATLAS_BENCH_RECORD=1`, sem a variável `VERCEL` e com host local ou de rede privada. Nome de arquivo gerado no servidor, corpo limitado a 2 MB.

### D8. Comparação em condições equivalentes

- **Decisão:** mesmos dados, mesmo gerador de trilhas com semente, mesmo roteiro de câmera convertido para cada motor, mesmo campo de visão vertical (36,87°), mesma razão de pixels e MSAA desligado nos dois. Cada motor usa o caminho idiomático dele: atributos binários no deck.gl, `PointPrimitiveCollection` e uma primitiva com shader próprio no Cesium.
- **Por quê:** a pergunta da fase 0 é quanto custa fazer o Atlas em cada motor, não qual motor ganha num teste artificial.

### D9. `@cesium/engine` em vez do pacote `cesium`

- **Decisão:** o protótipo usa `@cesium/engine` 26.5.0, que é o motor do `cesium` 1.147.0 sem os widgets de interface.
- **Por quê:** o Atlas não usaria os widgets, e eles inflariam o tamanho medido do Cesium. Assim a comparação de tamanho é justa com o Cesium.

### D10. Fontes hospedadas no projeto

- **Decisão:** IBM Plex Sans, Sans Condensed e Mono (licença OFL), só o subconjunto latino, em `apps/web/src/app/fonts`, via `next/font/local`. O texto da licença e o aviso de copyright ficam ao lado dos arquivos, em `OFL-IBM-Plex.txt`.
- **Por quê:** o build travava esperando o Google Fonts. Build não deve depender de rede.

### D11. Patch no `satellite.js` 7.2.0

- **Decisão:** um patch do pnpm (`patches/satellite.js@7.2.0.patch`) remove do ponto de entrada a reexportação do runtime WebAssembly com threads.
- **Por quê:** esse runtime importa `node:module` e `node:worker_threads`. O webpack falha e o Turbopack trava sem erro no build de produção. O Atlas usa só o SGP4 em JavaScript. O mapa de exports do pacote não permite importar só essa parte.
- **Muda se:** o pacote publicar uma entrada sem WebAssembly. Vale abrir uma issue no projeto.

### D12. Tailwind removido

- **Decisão:** CSS próprio com variáveis, no lugar do Tailwind que veio com o modelo do Next.
- **Por quê:** a interface da fase 0 é pequena e a direção visual pede controle fino de tipografia e camadas.

### D13. Trilhas como linhas finas com fade calculado na GPU

- **Decisão:** as trilhas usam uma camada própria do deck.gl (`TrailLinesLayer`): segmentos de linha simples, com o carimbo de tempo em cada vértice e o fade calculado no shader. É a mesma técnica da primitiva usada no Cesium. O `TripsLayer` continua acessível com `?debug=trips`.
- **Por quê:** o `TripsLayer` desenha cada segmento como uma faixa larga com junções, cerca de seis vezes mais vértices. Com 50 mil trilhas a 60 Hz, ele ficou em 16 qps e a linha fina em 57 qps. Para replays com milhares de aviões, a linha fina é o caminho certo. A faixa larga fica para as poucas trilhas em destaque de um momento.
- **Muda se:** for preciso largura maior que 1 pixel em muitas trilhas ao mesmo tempo. Aí a saída é gerar a faixa no shader com instâncias simples, sem junções.

### D14. Pontos em movimento com posições de três componentes

- **Decisão:** as posições que mudam a cada quadro vão para o deck.gl como `Float32Array` de três componentes (lon, lat, altura).
- **Por quê:** com dois componentes, o deck.gl percorre todos os pontos em JavaScript para completar o terceiro. Com três, ele só envia o buffer para a GPU.

## 2026-11-30 · Entre a fase 0 e a fase 1

### D15. Interface por cima do canvas: só o que o navegador compõe na GPU

- **Decisão:** tudo o que anima por cima do globo usa só `transform` e `opacity`, em elementos HTML. Nada de animação dentro de SVG, de `box-shadow` animado ou de refazer componentes a cada quadro. As partes fixas ficam memorizadas. O que muda a cada quadro é posicionado por `transform`.
- **Por quê:** no Safari, uma animação CSS dentro do SVG do eixo do tempo fazia o WebKit repintar o SVG inteiro a cada quadro. A cena caía de 60 para 24 qps. A medição que isolou isso está em `docs/medicoes/brutas/2026-11-30/safari-sondas`.
- **Como conferir:** toda mudança de interface passa por uma sonda de 10 s no Safari (`/?bench=probe`). Abaixo de 55 qps, não entra.

### D16. Três bases para toda informação: observado, calculado e reconstrução aproximada

- **Decisão:** todo dado e todo elemento visual declara de onde vem o que afirma. São três bases, e só três:
  - **Observado:** medido por instrumentos e publicado por uma fonte. Exemplos: hipocentro e magnitude de um terremoto, relatos de quem sentiu, um sismograma. Leva a fonte, o instante, o estado da revisão (preliminar ou revisado) e a incerteza, quando a fonte informa.
  - **Calculado:** derivado por um método determinístico e bem estabelecido, com precisão conhecida. Exemplos: posição do Sol, hora local, distância, razão de energia entre magnitudes, órbita a partir de elementos. Leva o método, as entradas e a precisão.
  - **Reconstrução aproximada:** imagem de algo que ninguém mediu ponto a ponto, gerada por um modelo simplificado. Exemplos: a frente de onda sísmica sobre o globo, a chegada da onda a cada estação, a área onde o tremor foi sentido. Leva o modelo e os limites dele.
- **Duas marcas separadas das bases:**
  - o tempo do dado: ao vivo, de arquivo ou previsão para o futuro;
  - sintético, que só existe em teste e nunca aparece no produto.
- **Na interface:** cada base tem um traço próprio, o mesmo em todo o produto: cheio para observado, fino e contínuo para calculado, tracejado com o sinal ≈ para reconstrução. Um número observado nunca aparece com a mesma aparência de um aproximado.
- **No texto:** os verbos acompanham a base. "Foi registrado" para o observado, "equivale a" ou "fica a" para o calculado, "deve ter chegado por volta de" para a reconstrução.
- **Por quê:** a credibilidade do Atlas depende de o público nunca confundir uma animação com uma medição.
- **Substitui:** os tipos real, histórico, calculado e sintético usados na legenda da fase 0.

## 2026-11-30 · Identidade consolidada

### D17. A Vigília é a fotografia, a Prancha é a página

- **Decisão:** a identidade do Atlas tem dois mundos sobre o mesmo globo.
  - **Vigília**, a experiência principal: o planeta fotografado agora, escuro, em ângulo, com o horizonte no quadro. Tratamento Natural: Blue Marble com relevo e fundo do mar, atmosfera própria no limbo, luzes em tom de sódio.
  - **Prancha**, a experiência editorial complementar: o mesmo globo em papel, hemisfério inteiro, norte para cima, com a folha de texto e as notas por base.
  - A passagem entre os dois é um gesto na mesma tela, não outra página.
- **Ficou de fora:** a direção Traço, o tratamento Anil e os títulos em didone. A Gravura (preto e branco com luzes em ouro) fica guardada como candidata para o Arquivo, sem decisão.
- **Por quê:** escolha de Mariana depois de duas rodadas de estudo, a segunda como protótipo interativo sobre o motor real. O globo é o meio, o momento é o produto, e a Prancha dá ao momento um lugar para ser lido.
- **Onde está:** especificação em [identidade/sistema.md](identidade/sistema.md), protótipo de referência em `/estudo`, tratamentos em `apps/web/src/engines/maplibre/looks.ts`.
- **Em aberto:** a imagem de dia vem direto do GIBS da NASA no protótipo. Antes de publicar, precisa de cópia no R2 e de uma decisão própria.

### D18. Uma letra só para os dois mundos

- **Decisão:** Newsreader para títulos, narração e leitura; Archivo Narrow para rótulos e ações; Fragment Mono para tempo e medidas. As três são hospedadas no projeto (D10) e têm licença OFL, com o texto da licença de cada uma ao lado dos arquivos, em `apps/web/src/identity/fonts`.
- **Por quê:** eram as famílias da Prancha. Usar as mesmas na Vigília é o que faz os dois mundos parecerem um produto só. A alternativa em didone perdia leitura sobre a imagem.
- **Substitui:** Jost, Spectral e DM Mono, do estudo da primeira rodada. A IBM Plex continua só na tela da fase 0, até ela ser trocada na etapa 4 da fase 1.

### D19. Efeito visual só com motivo, e escolha de imagem declarada

- **Decisão:** todo efeito visual precisa de um motivo físico ou narrativo que caiba em uma frase. Sem motivo, sai. O que for escolha de imagem, e não dado, é declarado no produto.
- **Já aplicado:**
  - saiu um brilho atrás da frente de onda. A reconstrução aproximada é só a linha tracejada (D16);
  - saiu uma faixa alaranjada no terminador. Vista do espaço, a cor quente fica no ar do limbo, não no chão.
- **Declarado hoje:** a atmosfera tem a espessura ampliada, 150 km contra cerca de 100 km visíveis numa foto. A imagem de dia é a composição sem nuvens de 2004 do Blue Marble, não o tempo de hoje.
- **Por quê:** o pedido de Mariana foi por uma direção de arte autoral e sóbria, sem enfeite gratuito e sem comprometer a precisão científica. A regra torna isso conferível.

## 2026-11-30 · Fase 1, etapa 1: modelo e motor

### D20. A entrada bruta é gravada primeiro, e o banco é uma projeção dela

- **Decisão:** toda resposta de fonte vai para o disco antes de ser processada (`var/captures`, um índice por dia em UTC). A normalização e o catálogo são funções puras em `packages/domain`. O banco guarda o resultado, mas pode ser apagado e reconstruído das capturas.
- **Por quê:** permite repetir um dia gravado e obter sempre o mesmo resultado, que é a condição para testar a detecção da etapa 2 em dados reais. Também separa erro de fonte de erro nosso.
- **Como conferir:** `pnpm engine verify` compara a assinatura do replay das capturas com a do banco.
- **O que faria mudar:** volume. Hoje são cerca de 3 mil buscas por dia, a maioria pequena. Se o replay de tudo ficar lento, entram fotos periódicas do catálogo.

### D21. Observação por fonte, com revisões

- **Decisão:** cada evento de cada fonte é uma observação com número de revisão. Abre-se revisão nova quando a fonte muda um campo de conteúdo, e a revisão guarda a lista do que mudou. Mudança só no carimbo de atualização da fonte não abre revisão. Uma versão com carimbo mais antigo que o guardado é ignorada.
- **Por quê:** a D16 pede que o observado leve a fonte, o instante e o estado da revisão. Guardar a história do que a fonte disse também é o que vai permitir dizer "a magnitude foi revista de 5,1 para 5,3". A regra do carimbo evita vai e vem quando dois endpoints da mesma fonte chegam com idades diferentes.
- **Fica para a etapa 2:** juntar a observação do USGS e a do EMSC num evento só.

### D22. Postgres oficial com PostGIS instalado por nós

- **Decisão:** a imagem de desenvolvimento parte de `postgres:17.12` e instala `postgresql-17-postgis-3` do repositório do próprio Postgres (`infra/postgres/Dockerfile`). O banco escuta só em `127.0.0.1:54329`, com usuário e senha de desenvolvimento no `compose.yaml`.
- **Por quê:** a imagem `postgis/postgis` só existe para amd64 (conferido hoje no Docker Hub) e rodaria emulada no Mac. A oficial tem arm64. A porta diferente da padrão evita briga com outro Postgres da máquina.
- **O que faria mudar:** produção. Lá a senha vem de variável de ambiente e o banco não fica exposto.

### D23. Coleta simples, sem agendador e sem identificar o projeto

- **Decisão:** quatro endpoints em temporizadores dentro do processo: a última hora de cada fonte a cada minuto e as últimas 24 horas a cada 15 minutos. Leitura por `node:http`. O agente de usuário é genérico (`quake-collector/0.1`) e pode ser trocado por `ENGINE_USER_AGENT`.
- **Por quê:** o USGS atualiza os feeds a cada minuto e manda cache de 60 s; o EMSC manda cache de 15 s. Buscar mais rápido não traz nada. O `pg-boss` foi aprovado no plano, mas ainda não há tarefa que precise dele, então não foi instalado.
- **Dependência nova:** só o `pg` 8.23.1, já prevista no plano.

## 2026-11-30 · Fase 1, etapa 2: detecção

### D24. Detecção como função pura sobre o catálogo, com fusão na leitura

- **Decisão:** a detecção recebe observações e uma hora e devolve eventos e momentos. Não lê rede nem banco. A fusão entre USGS e EMSC (60 s, 100 km, 0,5 de magnitude) acontece ali, a cada rodada, e não altera as observações guardadas.
- **Por quê:** mantém a propriedade da D20: dá para rodar a detecção sobre qualquer período gravado e obter o mesmo resultado. Mudar uma regra não exige migrar dado.
- **Custo medido:** 30 dias das duas fontes (20.540 observações) levam cerca de 70 ms.

### D25. Grupos por Gardner e Knopoff, e enxame por janela improvável

- **Decisão:** os grupos saem das janelas de Gardner e Knopoff, com ligação em cadeia. O grupo é sequência quando o maior tremor domina (0,5 ou mais acima da média dos três seguintes). É enxame quando não domina e alguma janela de 1, 3 ou 7 dias tem uma contagem com probabilidade menor que 1 em 10 mil, dado o histórico do lugar.
- **Por quê a média dos três seguintes:** a lei de Båth compara o principal com a maior réplica, mas a Turquia de 2023 teve dois principais (7,8 e 7,5) e seria lida como enxame. Com a média dos três, os seis casos de referência saem certos.
- **Por quê janelas curtas:** em lugares muito ativos, um grupo de semanas dilui um surto de horas. O teste no grupo inteiro não via os seis tremores das Molucas em 28 e 29/11.
- **Casos de referência em teste:** Turquia 2023, Noto 2024, Reykjanes 2023, Santorini 2025, Kamchatka 2025 e Mutuípe (Bahia) 2020.

### D26. Notável por três motivos, nota pela fórmula da proposta

- **Decisão:** um tremor é notável por ser forte (magnitude 6 ou mais), raro ali (retorno de 5 anos ou mais) ou perto de gente (4,5 ou mais com 500 mil pessoas no raio em que se sente). A nota é intensidade × raridade × exposição × confiança, com piso de 0,3 na raridade e na exposição para um fator não zerar a conta. O feed tem teto diário por tipo.
- **Saiu da fórmula da proposta:** a visualidade. Todo terremoto tem replay.
- **Resultado em 30 dias reais:** 50 momentos, 40 no feed, 1,3 por dia. Fica abaixo do alvo de 3 a 8 por dia. Os limiares não foram afrouxados para bater a meta: a lista em [revisao/momentos-30-dias.md](revisao/momentos-30-dias.md) é para você dizer se falta coisa ou se a meta é que estava alta.
- **O que faria mudar:** a sua revisão da lista.

## 2026-11-30 · Fase 1, etapa 3: contexto e texto

### D27. Texto montado só a partir de fatos, cada um com a sua base

- **Decisão:** cada momento vira uma lista de fatos, e cada fato tem base (D16), rótulo, o texto que aparece e de onde veio. Os modelos de frase só usam o texto dos fatos. Um teste extrai todos os números de títulos, aberturas e parágrafos e confere que cada um existe nos fatos.
- **Por quê:** o plano pediu texto sem IA generativa e sem número inventado. Com a regra no teste, uma frase nova não passa se trouxer um número que não veio do dado.
- **Verbos por base:** "registrou" para o observado; "fica", "liberou cerca de" e "o último tão forte foi em" para o calculado; "cerca de", "costuma ser sentido" e "numa estimativa simples" para a reconstrução aproximada.
- **Onde o modelo afirma menos do que poderia:** o PB2002 marca subducção com `/` ou `\`, mas o sentido depende da geometria. O texto diz só que uma placa mergulha sob a outra, sem dizer qual.

### D28. Dados de contexto e nomes em português do Brasil

- **Decisão:** cidades do GeoNames (15 mil habitantes ou mais, com fuso e estado no Brasil), países e mares do Natural Earth v5.1.2, placas do PB2002 e o catálogo histórico do USGS, todos salvos como fixture por `scripts/context-data.ts`. Os nomes de país saem do `Intl.DisplayNames` em pt-BR. Uma lista curta e conferida dá o nome brasileiro de cerca de 50 cidades grandes.
- **O que foi descartado:** os nomes em português do Natural Earth. Seguem a grafia de Portugal (Moscovo, Teerão, Banguecoque) e casavam cidades erradas (Niamey virou Maradi).
- **A cidade de referência é do mesmo país:** sem isso, o tremor do Yukon aparecia como "a 337 km de Juneau, Estados Unidos".
- **Licenças:** GeoNames CC BY 4.0 e PB2002 ODC-BY 1.0 pedem crédito, que está no rodapé das páginas. Natural Earth e USGS são domínio público.
- **Tamanho:** cerca de 6 MB de fixtures novas, a maior parte o catálogo histórico (296.933 tremores, 2,8 MB comprimido).

### D29. A página do momento lê o motor e usa a Prancha

- **Decisão:** `/momentos` e `/momentos/[id]` são páginas do Next que leem o motor em `ENGINE_URL`. O texto é montado no motor, onde estão os dados de contexto, e não no site. As fichas ficam em Markdown em `content/fichas` e viram `/fichas`.
- **Por quê a Prancha:** o sistema de identidade (D17) diz que a Prancha é a página. Texto longo, notas e fontes pedem papel e tinta.
- **Fica para a etapa 4:** o globo nas páginas, e a tela principal lendo os momentos do motor.

## 2026-11-30 · Fase 1, etapa 4: o globo a serviço do momento

### D30. O Arquivo é a mesma detecção rodada uma vez sobre o catálogo

- **Decisão:** `pnpm engine archive` roda a detecção de sempre sobre os 296.933 tremores do catálogo histórico e grava os 18.421 momentos em `archive_moment`, com os tremores de cada um. O id é a data em UTC, como `a-201103110546`.
- **Por quê:** o plano pediu o Arquivo "construído pelo mesmo motor". Rodar a cada partida custaria 30 s e 480 MB; gravar uma vez custa uma tabela.
- **Medido:** 29 s para montar. Encontrar os tremores de cada momento varrendo a lista inteira levava 212 s; um índice por chave resolveu.
- **Limites:** antes de 1973 só entram tremores de 6,5 ou mais, então quase tudo é notável e as réplicas somem. O catálogo histórico não tem profundidade. Os momentos de 28/11/2026 em diante vêm do motor ao vivo, não do Arquivo.

### D31. A tela principal é a Vigília lendo o motor

- **Decisão:** `/` passa a ser a Vigília com dados reais, construída sobre o protótipo de `/estudo` (direção de câmera, eixo de luz, sonda e Prancha). O site fala com o motor por `/api/motor`, que só repassa leituras conhecidas. A tela da fase 0 continua em `/` quando o endereço tem `shot`, `bench`, `hud`, `carga`, `look` ou `debug`, para não quebrar as medições.
- **Arquivo no globo:** anéis claros, do tamanho da magnitude. Na cor de sódio, os pontos sumiam entre as luzes das cidades no lado da noite.
- **Sem uma rodada de design própria:** a pedido de Mariana, a etapa seguiu direto do sistema de identidade (D17 a D19). O Arquivo, o "neste dia" e o "neste lugar" não tiveram proposta visual antes.
- **Sonda no Safari (D15), versão de produção:**
  - Arquivo: 57,6 e 59,9 qps em duas medições. Uma primeira medição de 50,4 foi feita com a camada de pontos recebendo dados novos a cada quadro; corrigido.
  - Agora: 54,4 com a câmera parada e 55,5 girando, com a máquina em carga 8 a 9 e outros globos abertos. Três medições anteriores, com carga de 12 a 26, deram 35 a 53. A hipótese de que o giro da câmera pesava foi descartada.
  - Fica no limite de 55. Vale repetir com a máquina livre: `pnpm bench:serve` e depois `/?fps=agora` no Safari, numa janela visível.


## 2026-11-30 · Revisão da fase 1, onda 1: estrutura e honestidade

### D32. Menos afirmações, todas sustentadas

- **Decisão:** seguir o [plano revisado](revisao/plano.md). O texto deixa de estimar população e de falar da altura do Sol. As placas ficam só para tremores rasos, a menos de 70 km de profundidade. O histórico só afirma o que o catálogo cobre: 7 ou mais desde 1900, 5 ou mais desde 1973, 4,5 ou mais desde 2000. Os enxames saem da publicação.
- **Por quê:** a revisão achou números publicados errados e frases que o catálogo não sustenta (N3 a N6). Corrigir cada uma exigiria fontes e métodos novos ao mesmo tempo. Retirar e rever um processo por vez é mais seguro.
- **Mantido:** o código dos processos adiados continua no lugar, com os testes rodando, e a lista de revisão mostra os enxames candidatos à parte. O Sol continua desenhando o globo.

### D33. O texto é gerado na detecção e gravado com versão

- **Decisão:** a descrição de cada momento é gerada quando a detecção grava o momento e fica na coluna `description`, com as versões dos métodos (`packages/domain/src/versions.ts`), o resumo dos arquivos de contexto e a versão do Node, do ICU e da base de fusos. A API só lê o que está gravado. A data sai sempre com o ano.
- **Por quê:** o cache em memória ficava velho quando mudavam os relatos ou a revisão da fonte (N12), e a etapa 5 precisa de uma versão fixa para imagens e pacotes de replay.
- **Custo:** os momentos ativos são descritos de novo a cada 5 minutos para pegar relatos novos. Leva poucos milissegundos por momento. Só o que mudou é gravado.

### D34. Momentos congelam, são retirados com referência e nunca repetem identificador

- **Decisão:** um momento encerrado sem tremor novo há 3 dias congela: grupo e tipo não mudam mais, só a revisão do tremor principal. Um momento absorvido por outro é retirado e aponta para ele. Um identificador já usado ganha sufixo. A detecção carrega os tremores dos momentos ativos mesmo fora da janela de 37 dias.
- **Por quê:** a janela deslizante mudava momentos antigos, e a reconciliação podia repetir identificadores e deixar órfãos (N9, N10). Um link compartilhado precisa abrir sempre a mesma coisa.
- **Arquivo:** cortado no primeiro tremor do ao vivo, com todos os momentos encerrados e identificadores que não dependem da ordem (R23).

### D35. Revisões do USGS por uma consulta de atualização, a cada hora

- **Decisão:** um quinto endereço de coleta, a consulta FDSN do USGS com `updatedafter`, a partir da última resposta boa menos 10 minutos, magnitude 2 ou mais, eventos dos últimos 60 dias e `includedeleted`. Um tremor apagado vira uma revisão que deixa de contar como terremoto.
- **Por quê:** 59% das revisões do USGS no mês de teste chegaram depois de 24 horas, fora dos feeds (N11). É a mesma fonte, sem dependência nova.
- **Conferido:** documentação do serviço lida em 30/11/2026. O padrão de `starttime` é 30 dias atrás, por isso o endereço pede 60 dias de forma explícita.

### D36. A emenda escura em 180° fica para a onda 3

- **Hipótese testada:** a linha escura no meridiano de 180° vinha das camadas do deck.gl. Medição: capturas com a noite desligada e com o deck.gl inteiro desligado. A linha continuou nas duas, e sumiu só com o fundo puro. Desligar o contorno da água também não resolveu.
- **Decisão:** a causa está no MapLibre ao desenhar as imagens da NASA no antimeridiano. Pelo tempo fechado da investigação, a correção fica para a onda 3, junto com o resto de R12.

## 2026-12-01 · Revisão da fase 1, onda 2: processo 2.1, réplicas e sequências

### D37. Réplicas pela janela clássica, com o raio da ruptura e contadas a partir de 4

- **Decisão:** o agrupamento usa a janela de Gardner e Knopoff sem encadeamento, do maior tremor para o menor. A partir de M7,5, o raio das réplicas cresce até o comprimento de ruptura de Wells e Coppersmith (1994). Os tremores anteriores ficam em até 14 dias e na distância clássica. Uma sequência exige 5 réplicas de magnitude 4 ou mais, e o texto conta a partir de 4 (4,5 e 6,5 no Arquivo, conforme o catálogo). Um notável leva o grupo inteiro, e nenhuma réplica vira momento à parte.
- **Por quê:** o encadeamento juntava anos de atividade (N1), e as contagens a partir de 2,5 mediam a densidade das redes locais, não o tremor (N2). No mês de teste, 151 das 156 réplicas do Panamá só vinham do EMSC.
- **Medido:**
  - Raio cheio da ruptura contra metade: em Sumatra 2004 a atividade segue alta até 850 km. Em Tōhoku e no Chile 2010, volta ao normal depois de 400 km, e o raio cheio inclui uns 6% de tremores comuns.
  - No Arquivo, nenhum dos 1.717 tremores de 7 ou mais fica sem momento.
  - Na lista de 30 dias, os momentos publicáveis vão de 41 para 36.
- **Detalhes:** ficha 4.5 em [como-funciona.md](como-funciona.md).

## 2026-12-01 · Revisão da fase 1, onda 2: processo 2.2, raridade e histórico

### D38. Raridade e histórico numa busca só, sem réplicas e com margem

- **Decisão:** a raridade da pontuação, a frase de histórico e o motivo da lista de revisão vêm da mesma busca no catálogo histórico do USGS. Ela conta só tremores principais, separados pelo agrupamento da D37, de magnitude igual ou maior, a até 300 km, nos anos em que o catálogo é completo para a magnitude, até uma hora antes do momento. Um tremor é raro quando o limite inferior de 90% do período de retorno passa de 5 anos. Abaixo de 4,5, a comparação é com 4,5, e a taxa desce por Gutenberg e Richter. A grade de frequência separada sai do repositório.
- **Por quê:** a raridade e o histórico eram duas contas sobre o mesmo catálogo e se contradiziam (R7). Tual saía raro, um a cada 9,7 anos, com um 6,7 na mesma área em 2025. Sem nenhum tremor por perto, o número vinha só de uma suposição fixa, como os 429 anos de Watson Lake.
- **Medido:**
  - Raio de 200 km contra 300 km nos casos de referência: com 200 km, as contagens de 6 ou mais caem para 0 a 3 e o limite vira quase só margem. A dorsal Pacífico-Antártica tem 1 principal a até 200 km e 8 a até 300 km.
  - Tirar as réplicas leva 1,1 s para os 296.933 tremores do catálogo. Perto de Hasaki, 70 tremores de 6,1 ou mais viram 32 sequências.
  - Na lista de 30 dias, os momentos publicáveis vão de 36 para 29. No Arquivo, de 15.690 para 13.530, sem nenhum tremor de 7 ou mais fora de um momento.
- **Detalhes:** ficha 4.6 em [como-funciona.md](como-funciona.md).

### D39. Réplicas de terremotos fora da vista do ao vivo, pelo catálogo já carregado

- **Decisão:** antes de classificar um grupo do ao vivo, a detecção procura um terremoto maior em cuja janela de réplicas (D37) o principal do grupo caia, entre os principais do catálogo histórico anteriores aos 37 dias e os principais dos momentos congelados. Se achar, o grupo é uma réplica: nunca sequência, enxame ou "raro", e só vira momento pela relevância própria, com o texto dizendo de qual terremoto é réplica.
- **Por quê:** a detecção só vê 37 dias, e tira os tremores dos momentos congelados. Uma réplica de um terremoto fora dessa vista virava momento próprio, contra a regra da D37. No mês de teste, eram 8 dos 29 momentos, como o 6,7 de Yelizovo, réplica do 8,8 da Kamchatka em 2025.
- **Como ficou simples:** usa o catálogo e o agrupamento que a D38 já carrega, e a lista de momentos congelados que a detecção já lê. Nenhum dado novo, nenhuma consulta nova.
- **Medido:** 5 das 8 réplicas ficam por relevância própria (4 fortes e Tsunagi, pela gente perto). Ruteng, Panamá e Puerto Madero saem. Os momentos publicáveis vão de 29 para 26, e os enxames suspensos de 10 para 5.
- **Detalhes:** ficha 4.5 em [como-funciona.md](como-funciona.md).

## 2026-12-01 · Revisão da fase 1, onda 2: processo 2.3, relevância

### D40. Relevância pelo impacto que o USGS observa e pela maior cidade perto do foco

- **Decisão:** um tremor também vira momento quando o USGS o chama de significativo (significância acima de 600) ou dá alerta PAGER amarelo ou mais. A soma da população no raio de percepção sai. No lugar dela entra a maior cidade a até 50, 100 ou 200 km do foco, conforme a magnitude: "perto de cidade grande" com 500 mil habitantes ou mais, e "raro" só se houver alguma cidade a essa distância. A população segue só por dentro, como pedia a decisão B do plano, que estava em aberto e segue a recomendação.
- **Por quê:** os critérios deixavam de fora tremores sentidos por muita gente e deixavam entrar raros onde ninguém mora (R6). A soma no raio inflava com bairros e zerava com a profundidade (N3).
- **Conferido:** o corte de 600 e a fórmula da significância, em earthquake.usgs.gov/earthquakes/browse/significant.php, em 01/12/2026.
- **Medido:**
  - Os 14 tremores do mês com 500 relatos ou mais são americanos. Uma regra própria de relatos só pegaria tremores americanos, 9 deles pequenos, da região de Los Angeles. Por isso o corte é o do USGS.
  - Com o raio de percepção antigo, Ürümqi ficava de fora por 3 km. Com cidade grande de 1 milhão, saíam Tsunagi e Chaparral.
  - Na lista de 30 dias, os momentos vão de 26 para 32, 1,1 por dia, e o teto diário não é atingido. Entram quatro dos cinco esquecidos do diagnóstico. Lea Hill fica de fora, com significância 489.
- **Detalhes:** ficha 4.7 em [como-funciona.md](como-funciona.md).

## 2026-12-01 · Revisão da fase 1, onda 2: processo 2.4, lugar

### D41. Título pela cidade de referência, mar pela região da fonte

- **Decisão:** o título usa a cidade que pesa mais quando a população é dividida pelo quadrado da distância, buscada primeiro até 50, 100 ou 200 km, conforme a magnitude, e depois até 300 km, no país do epicentro quando ele está em terra. No mar, sem cidade até 300 km, usa a região que o USGS ou o EMSC mandam, traduzida por uma tabela das regiões que apareceram, e o nome do oceano só em último caso. A frase do texto continua com a cidade mais próxima.
- **Por quê:** a cidade mais próxima dava bairros e cidades pequenas no lugar das que o leitor conhece, e o mar longe de cidades dava "no Oceano Pacífico" para Tōhoku (R1, R2).
- **Medido:** a maior cidade da faixa escolhia San Jose para São Francisco 1906. População ÷ distância escolhia Tóquio para Noto. Com o quadrado da distância e a faixa por magnitude, os cinco casos de referência saem certos. No Arquivo, os títulos com "Oceano" vão de 3.189 para 2.022.
- **Fica para depois:** a região Flinn-Engdahl calculada pelas coordenadas, para o Arquivo. Exige um arquivo novo, a tabela de 1995, e por isso fica para a sua decisão.
- **Detalhes:** ficha 4.8 em [como-funciona.md](como-funciona.md).

## 2026-12-01 · Revisão da fase 1, onda 2: processo 2.5, placas

### D42. Placas na forma reduzida, com o interior de volta por três condições medidas

- **Decisão:** a frase de placas continua só para tremores a menos de 70 km de profundidade. Perto de uma fronteira, a até 150 km, vale o tipo do trecho mais próximo, e a subducção ganha quando está a até 25 km a mais. "No interior da placa" volta só a mais de 300 km de qualquer fronteira, com menos de 20 tremores principais de 4,5 ou mais a até 300 km desde 2000, e nenhum de 7 ou mais desde 1900.
- **Por quê:** a forma reduzida da onda 1 tirou os erros dos tremores profundos (N4). Faltava saber quando o "interior" é verdade sem chamar de interior faixas largas de colisão, e conferir os tipos com casos conhecidos.
- **Medido:**
  - A distância sozinha não serve: o Tian Shan fica a 1.476 km de uma fronteira do PB2002, mais que o Congo e a Índia central.
  - A atividade separa: de 0 a 14 tremores em 12 interiores, de 62 a 520 em 10 lugares de faixas de colisão. A Mongólia, com 13, sai pela condição do 7 ou mais.
  - A subducção sem limite trocava a falha de Mendocino por uma fossa a 59 km. Com 25 km, mudam 15 dos 329 tremores rasos do mês, quase todos empates.
- **Fica como limite:** o tipo vem do modelo, e erra na Turquia em 2023 e no sul da China.
- **Detalhes:** ficha 4.9 em [como-funciona.md](como-funciona.md).

## 2026-12-01 · Revisão da fase 1, onda 3: títulos e aberturas

### D43. Cada peça do cartão diz uma coisa só, e a magnitude fica sempre à vista

- **Decisão:** a linha de cima diz o tipo, a data e o país. O título diz o fato principal e o lugar, sem magnitude e sem país, em até duas linhas. A abertura diz a característica mais interessante que o título não disse, e não a data e a hora. Os números do cartão começam sempre pela magnitude e não repetem a abertura. Os grandes terremotos usam o nome que o USGS dá ao evento. O cartão passa a ter `min(44vw, 720px)` de largura nas telas largas.
- **Por quê:** os títulos eram mecânicos e repetiam o lugar da linha de cima (R3). Toda abertura falava da hora ou da luz (R4). Com a magnitude fora do título, ela precisa continuar visível em todos os tamanhos, inclusive onde a fileira de números some.
- **Aprovado:** em duas rodadas de proposta, com as palavras de tamanho ligadas a faixas objetivas (abaixo de 6, de 6 a 6,9, a partir de 7), os nomes "do Alasca" e "de Sumatra-Andamã", e a largura A.
- **Medido:** os 4.707 títulos cabem em duas linhas de 1024 a 1920 px de largura. No Safari, Agora a 60 quadros por segundo e Arquivo a 59.
- **Detalhes:** ficha 4.10 em [como-funciona.md](como-funciona.md).

## 2026-12-01 · Revisão da fase 1, onda 3: elementos gráficos (R12)

### D44. Menos elementos, cada um com nome e finalidade

- **Decisão:**
  - A órbita da Estação Espacial aparece só em Agora, com os últimos 6 minutos da trajetória, o ponto e o nome.
  - O véu azul do crepúsculo sai da Vigília.
  - Na reconstituição, a linha do cartão diz só o que os pontos que acendem são e que a chegada é estimada: "Pela estimativa, a onda P já chegou a 3 das 164 estações sismológicas", com a marca de reconstrução aproximada. As distâncias das ondas ficam só nos anéis do globo.
  - As marcas de base continuam.
  - O "Como ler" fica para depois.
- **Por quê:** avaliados como por quem abre o Atlas pela primeira vez, a linha inteira da órbita cruzava o texto e não dizia o que era, o véu parecia defeito e a linha da reconstituição repetia os anéis em código. As chegadas às estações são calculadas pela tabela aproximada de tempos de percurso, não observadas, e o texto antigo não dizia isso.
- **Aprovado:** com capturas comparativas da interface real, em [revisao/r12-elementos-graficos.md](revisao/r12-elementos-graficos.md).
- **Medido:** Safari a 59,8 e 58,9 quadros por segundo, depois da mudança.
- **Pendente antes da publicação:** a emenda em 180° (D36) e os anéis da onda que às vezes aparecem quebrados.

## 2026-12-01 · Revisão da fase 1, onda 3: usabilidade

### D45. Texto legível sobre qualquer terra, nenhuma letra abaixo de 12 px e um Arquivo com hierarquia

- **Decisão:**
  - Todo texto da Vigília leva um halo escuro e difuso. O véu continua como estava.
  - Nenhum texto fica abaixo de 12 px. A legenda dos números vai a 15 px, e as legendas apagadas passam de 46% para 62% de opacidade.
  - A coluna do Arquivo passa a ter até 560 px, ou 40% da tela, e perde o filtro de tipo. O enquadramento do globo acompanha a coluna.
  - As marcas do Arquivo ganham tamanho e brilho pela magnitude. Os maiores ficam por baixo, com preenchimento leve, e todas levam um contorno escuro.
  - No celular, o nome da base fica sempre ao lado da legenda do número. No computador, aparece ao passar o cursor.
  - A entrada 11250625 do GeoNames, uma cópia de Arifwala posta no Baluchistão, sai das cidades.
- **Por quê:**
  - **Contraste.** De dia sobre deserto, a abertura caía para 2,8:1 e a legenda dos números para 2,7:1. O halo resolve sem escurecer a fotografia, que o véu escureceria.
  - **Tamanho.** A Archivo Narrow em maiúsculas espaçadas mal passava de 7 px de altura em 10,5 px.
  - **Coluna.** A coluna tinha três fileiras de botões e cabiam quatro itens. O filtro de tipo era um detalhe do método que esvaziava o globo sem aviso.
  - **Marcas.** Os anéis eram iguais: entre um tremor de 7,0 e um de 9,1, a diferença era de 6 px de raio.
- **Recusado:** o diâmetro do círculo como comprimento aproximado da ruptura. Aumenta a sobreposição e pode ser lido como área afetada. Pode voltar na visualização de um terremoto só, onde dá para explicar.
- **Aprovado:** com capturas comparativas da interface real, em [revisao/usabilidade.md](revisao/usabilidade.md).
- **Medido:** no pior caso, dia sobre deserto, o pior contraste de cada grupo de texto passou de 2,7 a 4,7:1 para 5,7 a 11:1. Nenhum texto abaixo de 12 px. Safari a 59,8 quadros por segundo em Agora e 58,6 no Arquivo.
- **Corrigido de passagem:** as marcas do Arquivo gravavam profundidade e escondiam pedaços umas das outras. É a próxima hipótese para os anéis quebrados da reconstituição.

## 2026-12-01 · Revisão da fase 1, onda 3: o Arquivo (R13)

### D46. O Arquivo abre onde a lista está, e a lista e o globo mostram a mesma coisa

- **Decisão:**
  - **Abertura.** O globo abre no centro que mostra mais itens da lista, com peso maior para os primeiros, e vira de novo quando a lista muda. No modo lugar, fica onde a pessoa tocou.
  - **Numerais.** Os da lista aparecem no globo e chegam em ordem, de I a XII. Quando dois ficam a menos de 34 px, o de baixo na lista mostra só o anel.
  - **Cursor e foco.** Destacam o item e o anel, sem mover a câmera.
  - **Localizar e abrir.** Clique, toque ou Enter localiza: destaca e vira o globo. "Ver o momento" abre. Esc limpa.
  - **O que o globo mostra.** Só o que o título descreve. O eixo das décadas destaca os resultados e apaga o resto.
  - **Celular.** O globo fica mais distante no Arquivo.
- **Por quê:** o Arquivo abria onde Agora estava. Às 17h50 UTC, era a África, sem nenhum dos doze da lista à vista e sem numerais no globo. Em "Neste dia", a lista tinha um tremor e o globo, 3.680.
- **Recusado:** girar a câmera ao passar o cursor, que move o globo sem querer. O botão "Ver no globo" em cada linha, que no celular cobria a data. O resto do catálogo como contexto apagado no globo, que quase não aparecia de dia e pedia explicação.
- **Movimento reduzido:** voos instantâneos e numerais sem sequência.
- **Medido:** Safari a 60 quadros por segundo no Arquivo e 59,9 em Agora.
- **Detalhes:** [revisao/r13-arquivo.md](revisao/r13-arquivo.md).

## 2026-12-01 · Revisão da fase 1, onda 3: celular (R17)

### D47. Nada sai da tela nem se sobrepõe no celular, e o Arquivo cabe acima do painel

- **Decisão:**
  - **Rótulos nas bordas.** A hora do eixo e os nomes das ondas viram para o lado de dentro quando sairiam da tela. As horas do eixo que encostariam em "AGORA" ou na borda perdem o rótulo, e a marca continua.
  - **Relógio.** Fica em 12 px abaixo de 400 px de largura.
  - **Telas baixas (até 500 px).** O título fica menor, a abertura sai e o cartão ganha a altura e a largura que precisa. Na horizontal, a fileira compacta de momentos vai para a linha do cabeçalho.
  - **Fileira compacta.** O chip "∗" passa a dizer "Neste dia".
  - **Arquivo no celular.** O globo é dimensionado para caber entre o relógio e o painel, uns 286 px num iPhone, e os anéis diminuem na mesma proporção, até 55%. Ajustado na aprovação: a primeira versão tinha deixado o globo e os anéis menores pequenos e apagados demais.
  - **Área segura.** A interface fica dentro da área segura do aparelho.
  - **Giro do aparelho.** Ao girar, o globo volta ao enquadramento da cena.
- **Por quê:** em 360 px o nome encostava no relógio. A hora, os nomes das ondas e os minutos da reconstituição saíam da tela. Deitado, o cartão perdia os números e os botões. No Arquivo, o globo ficava atrás do cabeçalho e os anéis formavam manchas brancas.
- **Medido:** nenhum texto fora da tela em 390 e 360 px. Safari a 60 e 59 quadros por segundo.
- **Detalhes:** [revisao/r17-celular.md](revisao/r17-celular.md).

## 2026-12-01 · Revisão da fase 1, onda 3: a primeira impressão em Agora (R14)

### D48. Agora fala do presente, e o globo abre nele

- **Decisão:**
  - **A manchete é sempre atual.** É o momento atual mais relevante: tremor principal nas últimas 24 horas, ou sequência e enxame com tremor nas últimas 48 horas, conferido a cada pedido. O "Neste dia" fica só na coluna ao lado.
  - **Dia calmo.** Sem momento atual e com as fontes em dia, a manchete é "N tremores registrados nas últimas 24 horas", com o critério e as fontes na linha de cima, o lugar do maior e a contagem dos de 4,5 ou mais na mesma janela.
  - **Fontes atrasadas.** Se a última busca bem-sucedida no USGS ou no EMSC passou de 15 minutos, a tela diz que os registros estão atrasados, e não que o dia está calmo.
  - **Câmera.** Abre no acontecimento em destaque uma vez, quando os dados chegam, se a pessoa ainda não mexeu no globo. Atualizações nunca movem a câmera. Sem momento atual, a abertura continua na linha do anoitecer. Isso fecha a decisão 7.
  - **Textos.** "Abrir o arquivo" vira "Os maiores desde 1900" ("Arquivo" no celular). A legenda do eixo diz "Tremores de magnitude 3,5 ou mais nas últimas 24 horas · a cor é a luz do dia no centro da imagem", e o corte do eixo passou de 3,6 para 3,5.
- **Por quê:** avaliada por quem nunca ouviu falar do Atlas, a tela abria com um terremoto de 1928 como manchete e "Nenhum momento nas últimas 24 horas" ao lado. Enquanto isso, uma sequência de 7,4 seguia ativa no Mar de Bering, fora da janela de 24 horas porque tinha começado 40 horas antes. O globo olhava para a Europa à noite.
- **Medido:** a janela do dia calmo é testada nas bordas. No Chrome do projeto, Agora e Arquivo a 60 quadros por segundo.
- **Fica para o R19:** o coletor ficou 29 horas parado sem ninguém saber. O aviso a quem mantém o motor e a marca de fonte atrasada também no cartão de um momento entram no R19.
- **Detalhes:** [revisao/r14-primeira-impressao.md](revisao/r14-primeira-impressao.md).

## 2026-12-01 · Revisão da fase 1: defeitos de antes da publicação

### D49. Marcas acima da superfície, emenda consertada na imagem e leituras que resistem a uma queda do banco

- **Decisão:**
  - **Marcas.** As marcas dos tremores, os anéis das ondas e as marcas do Arquivo não gravam profundidade e ficam 2 km acima da superfície do globo.
  - **Emenda.** A camada do dia passa por um protocolo próprio que cobre a faixa escura no fim dos ladrilhos que terminam em 180°.
  - **Banco.** No motor, as leituras tentam de novo até 4 vezes quando a conexão cai ou o banco está em recuperação. As escritas nunca são repetidas.
- **Por quê:** os anéis quebrados vinham das marcas escondendo umas às outras e disputando profundidade com a superfície. A emenda vem das próprias imagens da NASA, com uma faixa sem dado que dobra de largura a cada zoom. A queda do motor vinha de um reinício de 4 s do Postgres.
- **Prancha (escolha sua):** a câmera chega ao enquadramento, o globo espera os ladrilhos por até 1,2 s e só então mistura as cores. O relevo do papel aparece em 300 ms quando chega atrasado, porque, sem cache, os ladrilhos levam de 3 a 5 s.
- **Hora no mar:** sem cidade de referência perto, a tela mostra a hora em UTC, como a descrição já fazia, e não chama de hora local.
- **Detalhes:** [revisao/defeitos.md](revisao/defeitos.md).

## 2026-12-01 · Revisão da fase 1: coletor parado (R19, parte da coleta)

### D50. A coleta atrasada é dita para quem mantém o motor e para quem olha a tela

- **Decisão:** um endereço da coleta está atrasado quando a última busca bem-sucedida passou de três intervalos dele, com um mínimo de 15 minutos. O motor expõe isso em `GET /health` (200 ou 503) e no fim de `pnpm engine status`, que sai com código 1 quando há atraso. Na tela, com os registros atrasados, o relógio troca o "● Agora" por "Últimos registros há N", também quando há um momento atual.
- **Por quê:** o coletor ficou 29 horas parado sem aviso, e a tela continuava dizendo "Agora".
- **O resto do R19** (`verify` das revisões e capturas, `report` só de leitura, `rebuild` sem tocar nos momentos e a trava de um escritor por vez) já estava feito num commit anterior desta revisão (`d2d991b`) e foi conferido no banco local. O R19 está completo.
- **Detalhes:** [revisao/r19-coleta.md](revisao/r19-coleta.md).

## 2026-12-01 · Revisão da fase 1: opcionais da onda 3

### D51. Nomes consagrados com base no USGS, Prancha que se folheia com volta, e sem ícones de tipo

- **Decisão:**
  - **Nomes (O1).** 49 tremores do Arquivo levam o nome consagrado. Os 20 maiores desde 1900 e os de 3 mil mortes ou mais são o ponto de partida, sem ser critério excludente: Loma Prieta e Northridge entraram por serem historicamente reconhecidos. O USGS identifica cada evento. O nome em português vale quando fontes confiáveis o sustentam, como em "O grande terremoto de Kantō", "O terremoto de Haiyuan", "O terremoto do México de 1985" e "O terremoto de Mianmar de 2025". A nota do nome declara a fonte.
  - **Antes, nesta área (O2).** O fim da Prancha mostra os três maiores momentos do Arquivo num raio de 300 km, anteriores ao momento aberto. Tocar num deles folheia a Prancha. "Prancha anterior", no topo, e o voltar do navegador refazem o percurso para trás sem sair da Prancha.
  - **Ícones (O3).** Os ícones dos tipos de momento não voltam. O rótulo basta, e o globo já desenha o padrão de cada tipo.
- **Por quê:** os nomes são como o público conhece os grandes terremotos, e o Arquivo tinha só quatro. A Prancha passa a contar a história sísmica de uma região a partir de qualquer momento, inclusive um em andamento. Os ícones se repetiam em quase toda linha e liam como outra coisa.
- **Medido:** os 49 nomes casam com um momento do Arquivo. No Chrome sem janela, Agora e Arquivo a 60 quadros por segundo.
- **Detalhes:** [revisao/opcionais.md](revisao/opcionais.md).

## 2026-12-02 · Etapa 5: reconstituição

### D52. Plano da etapa 5 e busca geográfica logo depois

- **Decisão:** o plano em [etapa-5.md](etapa-5.md), com as recomendações aprovadas.
  - **Primeiro o corte.** O corte entre o Arquivo e o ao vivo é corrigido antes de tudo (passo 5.0).
  - **Ondas.** Os tempos de percurso vêm das tabelas publicadas do ak135, guardadas como fixture e interpoladas em distância e profundidade. Se a leitura não der certo, o plano B é calcular em TypeScript a partir do modelo. A validação usa as chegadas observadas que o USGS publica.
  - **Roteiro.** Cinco capítulos, entre 25 e 35 s, com as réplicas comprimindo até 3 dias. O detalhe volta como proposta visual.
  - **Pacote.** O pacote da reconstituição é servido pelo motor, com versão e cache. Arquivos no R2 só na publicação.
  - **Imagem de compartilhamento.** Provisoriamente, uma Prancha gerada pelo próprio Next.js. A escolha final vem com capturas.
  - **Fica de fora.** A página leve no celular só entra se a medição pedir. O sismograma real fica na etapa 6.
  - **Busca geográfica.** Vem depois da etapa 5 e antes da segunda categoria. Ela busca países, mares e cidades. Um país reúne os momentos que o Atlas já atribui a ele, e o contorno só enquadra a câmera.
- **Por quê:** a tabela de ondas escrita de memória é a base mais frágil da reconstituição. A cena precisa existir fora da tela para ser linkada e virar imagem. Fechar a primeira categoria sem ampliar o escopo pede nenhuma fonte nova e nenhum serviço novo.

### D53. O ao vivo começa no tremor mais antigo trazido pelos feeds

- **Decisão:** o Arquivo vai até o início do ao vivo. Esse início é o tremor mais antigo que chegou pelos feeds até 31 dias depois de acontecer, que é a janela mais longa deles (`all_month` do USGS e o mês do EMSC). Uma observação vista mais tarde é revisão tardia e não conta.
- **Por quê:** a consulta de atualização do USGS (D35) traz revisões de tremores de semanas antes. Contadas, elas faziam o início recuar de 31/10 para 06/10, e 17 momentos ficavam fora do Arquivo e do ao vivo ao mesmo tempo.
- **Como conferir:** o teste de `fromLiveFeed` no motor e `select until from archive_build` depois de `pnpm engine archive`.
- **Detalhes:** [etapa-5.md](etapa-5.md), passo 5.0.

### D54. Ondas pela tabela do ak135, com a profundidade do foco

- **Decisão:**
  - **Fonte.** Os tempos de percurso das ondas P e S vêm das tabelas de Kennett para o ak135, guardadas em `fixtures/ak135/`.
  - **Cálculo.** Interpolação de Hermite na distância e linear na profundidade, de 0 a 98°, para focos de 0 a 700 km.
  - **Onde vale.** Os anéis da reconstituição e a chegada às estações usam a profundidade do foco.
  - **Base.** Continua reconstrução aproximada.
- **Por quê:** a tabela antiga tinha sido escrita de memória, só para a superfície. Contra as chegadas medidas pelo USGS, ela errava a mediana em 15 s num foco a 132 km e em 59,5 s num foco a 598 km. Com o ak135, a mediana fica entre −0,1 e 0,2 s nos três casos, e 97% a 99% das chegadas ficam a até 3 s.
- **De onde vem a cópia:** o original da ANU não responde mais. A cópia em texto é a dos testes do ObsPy (LGPL), que a usa para conferir o próprio cálculo e o do TauP. Os números são os da tabela publicada.
- **Detalhes:** ficha 5.6 em [como-funciona.md](como-funciona.md) e [etapa-5.md](etapa-5.md), passo 5.1.

### D55. A reconstituição é um roteiro de cinco capítulos

- **Decisão:**
  - **Capítulos.** A reconstituição tem cinco: antes, ruptura, a onda, réplicas e depois. Dura 27 s quando há réplicas depois da onda e 19 s quando não há.
  - **Réplicas.** O capítulo vai até a última réplica, com relógio logarítmico. As recentes aparecem com anel e as antigas em pontilhado.
  - **A cena.** É uma função do tempo da tela.
  - **O eixo.** Vira o roteiro: os capítulos ficam marcados, e arrastar leva a cena para aquele ponto.
  - **O relógio.** Mostra sempre o tempo desde a ruptura, e uma linha de ritmo diz quanto o tempo está acelerado.
  - **Os controles.** Pausar, continuar, voltar e avançar capítulo, e rever, também pela barra de espaço.
  - **Arrastar o globo.** Solta só a câmera (O8).
  - **Movimento reduzido.** Cinco quadros fixos, com corte seco.
- **Por quê:** a reconstituição contava só os 11 primeiros minutos, sem dizer quanto o tempo estava comprimido. Com os 3 primeiros dias, como se pensou no plano, o capítulo de Sanriku (1933) ficaria vazio. Pela lei de Omori, num relógio logarítmico as réplicas chegam num ritmo quase constante.
- **Também corrigido:** os traços dos anéis que cruzavam 180° eram desenhados pelo lado longo do globo.
- **Medido:** 60 quadros por segundo durante a reconstituição, também com os 4.631 tremores de Tōhoku na cena.
- **Detalhes:** [revisao/etapa-5-roteiro.md](revisao/etapa-5-roteiro.md) e ficha 5.9 em [como-funciona.md](como-funciona.md).

### D56. Catálogo histórico com a profundidade e atualização mensal

- **Decisão:**
  - **A profundidade.** O catálogo histórico guarda a profundidade do foco que o USGS publica. Os momentos do Arquivo a usam na detecção, no texto e na reconstituição.
  - **Quando falta.** Nos 47 tremores sem profundidade, a reconstituição diz que calcula as ondas como se o tremor fosse raso.
  - **A rotina mensal.** O coletor atualiza o catálogo quando ele passa de 31 dias: baixa de novo do ComCat os anos dos últimos 60 dias, refaz o catálogo e remonta o Arquivo. Se falhar, tenta de novo depois de 24 horas.
  - **Pela mão.** `pnpm engine catalog` faz o mesmo na hora.
  - **O aviso.** O `status` e o `/health` avisam depois de 45 dias.
- **Por quê:** com a profundidade presumida zero, o ak135 (D54) não servia ao Arquivo. Um tremor de 631 km tinha a onda adiantada em mais de um minuto. Sem atualização, a busca de 37 dias passaria do fim do catálogo em 04/01/2027.
- **Efeito:** o Arquivo foi de 12.597 para 10.746 momentos. Saíram 1.850, de magnitude 4,5 a 5,9, que só entravam porque a regra "perto de cidade grande" (D40) media até o epicentro, e não até o foco. Nenhum de 7 ou mais saiu. A lista de revisão de 30 dias não mudou.
- **Detalhes:** [revisao/etapa-5-roteiro.md](revisao/etapa-5-roteiro.md) e [motor.md](motor.md).

### D57. O pacote da reconstituição, formato 1, servido pelo motor

- **Decisão:**
  - **O pacote.** O motor monta, para cada momento, o pacote da reconstituição: o tremor principal, o roteiro, as legendas, a regra do contador, os tremores observados e a chegada estimada da onda P às estações.
  - **A versão.** Sai do conteúdo e das versões dos métodos e dos dados.
  - **A rota.** O pacote é servido em `/moments/:id/replay`, com `ETag`. O cache é de um dia no Arquivo, uma hora num momento encerrado e um minuto num momento em andamento.
  - **O site.** Toca a cena a partir do pacote.
  - **A câmera.** Fica fora do pacote.
  - **Os arquivos no R2** ficam para a publicação, como aprovado na D52.
- **Por quê:** o link da cena (5.4) e a imagem de compartilhamento (5.5) precisam de uma cena que saia igual sempre. O fim do roteiro passou a vir do último tremor do momento, e não do relógio, para o pacote de um momento encerrado não mudar com o tempo.
- **Também:** a variante dos primeiros 3 dias, usada só na comparação do 5.2, saiu do código.
- **Medido:** os quatro momentos de referência saíram iguais byte a byte em duas leituras e depois de reiniciar o motor.
- **Detalhes:** ficha 5.10 em [como-funciona.md](como-funciona.md) e [etapa-5.md](etapa-5.md), passo 5.3.

### D58. O link guarda o instante desde a ruptura e, se movida, a câmera

- **Decisão:**
  - **O formato.** `?momento=…&instante=…` abre a reconstituição parada naquele instante, em segundos desde a ruptura. `&camera=…` entra só quando a pessoa moveu o globo.
  - **Pegar o link.** "Copiar link" fica nos controles, e o endereço da página acompanha a cena parada.
  - **No celular.** Os botões de capítulo viram só as setas.
  - **Os rótulos das ondas.** Somem enquanto cobririam o cabeçalho.
- **Por quê:** o tempo do tremor é o que o link quer guardar. A posição no roteiro mudaria se o roteiro mudasse de duração. Com a cena como função do tempo (D55), abrir o link é só achar o ponto do roteiro.
- **Medido:** o link copiado e aberto de novo voltou ao mesmo instante. No celular, os controles cabem numa linha. Agora, Arquivo e reconstituição seguem a 60 quadros por segundo.
- **Detalhes:** [revisao/etapa-5-link.md](revisao/etapa-5-link.md) e ficha 5.11 em [como-funciona.md](como-funciona.md).

### D59. A imagem de compartilhamento é uma Prancha gerada pelo Next.js

- **Decisão:**
  - **A imagem.** Cada momento tem uma imagem de 1200 × 630 em `/imagem/:id`, desenhada no servidor pelo gerador do próprio Next.js a partir do pacote da reconstituição.
  - **O mapa.** Um disco de 28° em volta do epicentro, com as cores da Prancha.
  - **O instante.** Com `?instante=`, a imagem mostra aquele ponto da reconstituição.
  - **As etiquetas.** A página do momento leva as etiquetas Open Graph e o cartão grande do Twitter/X.
  - **Os recursos.** O mapa vem do Natural Earth simplificado, e as fontes da identidade, em TTF.
  - **A fotografia do globo real** fica como possibilidade para depois da publicação.
- **Por quê:**
  - **Sem dependência nova:** o gerador já vem no Next 16, e não há Chrome na VPS nem ladrilhos da NASA na hora de gerar.
  - **Igual sempre:** a imagem sai igual byte a byte, como o pacote.
  - **Identidade:** a Prancha é a página do Atlas (D19).
  - **Legibilidade:** o disco de 28° deixa a região do tremor legível numa prévia de 400 px.
- **Medido:** de 0,05 a 0,6 s por imagem. Igual byte a byte no desenvolvimento e no build de produção.
- **Detalhes:** [revisao/etapa-5-imagem.md](revisao/etapa-5-imagem.md) e ficha 5.12 em [como-funciona.md](como-funciona.md).

### D60. O cartão do momento vem pronto no HTML

- **Decisão:**
  - **O cartão no HTML.** Com `?momento=` no endereço, o servidor manda o cartão do momento já preenchido: a linha de cima, com a data por extenso, o título, a abertura e os números. No lugar dos botões, ele diz "O globo está carregando.".
  - **A troca.** Quando o globo fica pronto, o cartão interativo aparece no mesmo lugar, e o provisório some.
  - **Link com instante.** O pacote da reconstituição é pedido junto com o globo, e a cena vai direto ao instante, sem o voo de abertura.
  - **O globo continua carregando por trás.** A alternativa de esperar um toque para carregá-lo fica para a publicação, se o custo de dados pedir.
- **Por quê:** o critério, fixado antes de medir, era o texto legível em até 3 s. Num celular com 4G lento, a interface ficava invisível até o globo carregar: a tela preta durava 9 s, e o título só aparecia entre 9,1 e 12,6 s.
- **Medido no mesmo perfil:**
  - a primeira pintura com conteúdo e o título do momento em 1,1 s;
  - a cena de um link com instante em 13,2 s, contra 21,4 s;
  - o globo segue pronto em cerca de 9 s;
  - Agora, Arquivo e a reconstituição a 60 quadros por segundo.
- **Detalhes:** [revisao/etapa-5-fechamento.md](revisao/etapa-5-fechamento.md).


### D61. As luzes da noite no repositório até o R2, e o globo segue sem elas

- **Decisão:**
  - **No repositório, por enquanto.** As duas imagens do Black Marble 2016, de 1,3 MB e 0,4 MB, saem do `.gitignore` e entram no repositório até existir a cópia no R2.
  - **O globo não depende delas.** Se a imagem não chegar, a tela principal desenha a noite com uma textura vazia. Ficam o dia, a noite e o crepúsculo, e somem as cidades acesas.
  - **A publicação** fica descrita em [publicacao.md](publicacao.md): as variáveis da Vercel, o motor na VPS e o que vai para o R2.
- **Por quê:**
  - **O build da Vercel** monta o site a partir do repositório. Sem as imagens, ele terminava sem erro, mas a tela principal parava ao preparar o globo e mostrava "Algo deu errado ao preparar o globo".
  - **Baixar no build** chamaria a NASA a cada publicação, contra a regra de baixar uma vez e guardar.
  - **Uma imagem que falta** não deve derrubar o globo, que é o meio de interação.
- **Medido no Chrome sem janela,** com as imagens bloqueadas: o globo e o cartão do momento aparecem, sem erro na página. O lado noturno perde também o contorno fraco dos continentes, que vem da mesma imagem.
- **Fica para a publicação:** mover as imagens para o R2 e voltar a ignorar `fixtures/imagery/`.

### D62. A busca geográfica, com o contorno do país e a costa de 300 km

- **Decisão:** as quatro recomendações da proposta em [revisao/busca.md](revisao/busca.md).
  - **O campo.** "Buscar um lugar" fica no cabeçalho, ao lado da marca. No celular, "Buscar" fica abaixo dela. A busca acha países, mares e cidades, com o número de momentos de cada um.
  - **O lugar no Arquivo.** Escolher um lugar leva ao Arquivo filtrado: a câmera enquadra o lugar, e o globo, o eixo e a lista mostram só os momentos dele. Combina com a magnitude e com um ano do eixo.
  - **O contorno.** O país escolhido ganha uma linha fina, por cima da noite. Mares e cidades não têm contorno.
  - **A costa.** Um país reúne os momentos do cartão e também os momentos sem país a até 300 km da costa dele. Isso revê, com um dado novo, a regra da D52, que só usava o país do cartão.
  - **A lista.** Até 3 momentos recentes do ao vivo e, depois, os maiores desde 1900.
  - **O Mar do Caribe.** "Mar das Caraíbas", a grafia de Portugal, vira "Mar do Caribe". A versão do texto passa a 12.
- **Por quê:**
  - **O contorno:** à noite, o país escolhido só aparecia pelas luzes das cidades. A linha mostra o lugar e deixa claro por que tremores no mar também entram.
  - **A costa:** só com o país do cartão, os Estados Unidos ficavam sem 285 momentos, 47 deles de magnitude 7 ou mais, como os das Ilhas Rat, Andreanof e Unimak. A Rússia ficava sem o das Ilhas Curilas. Eles não têm país porque nenhuma cidade de 15 mil habitantes fica perto.
  - **O Caribe:** buscar "caribe" não achava nada, e 86 textos do Arquivo usavam a grafia de Portugal.
- **Medido:**
  - 9.530 dos 10.746 momentos do Arquivo têm país, 1.510 deles pela costa;
  - a montagem do Arquivo passou de cerca de 15 s para 17 s;
  - a lista de revisão de 30 dias ficou igual;
  - a sonda de 10 s no build de produção deu 60 quadros por segundo em Agora, no Arquivo e com o Japão escolhido.
- **Achado no caminho:** a camada do rastro da Estação Espacial era reenviada ao deck.gl depois de descartada, quando a Estação sumia e voltava, e ele recusava. A camada agora vai como cópia nova a cada quadro.
- **Fica de fora:** o lugar no endereço da página, estados e províncias, e os outros nomes de mares suspeitos (Mar Arábico, Mar de Andamão e Mar de Alborão), que só mudam com uma fonte brasileira.
- **Detalhes:** [revisao/busca.md](revisao/busca.md) e ficha 5.13 em [como-funciona.md](como-funciona.md).

### D63. O motor e o banco na Railway, no lugar de uma VPS

- **Decisão:** sua, em 02/12/2026. O site continua na Vercel. O motor, o coletor e o PostgreSQL com PostGIS vão para a Railway, onde você já tem conta, sem VPS para contratar ou administrar.
  - **Dois serviços:**
    - o `motor`, do repositório, com um volume em `/data` para as capturas, o catálogo histórico e o cache do ComCat;
    - o `PostGIS`, da imagem `postgis/postgis:17-3.7`, com as mesmas versões do banco local e um volume próprio.
  - **A conexão** entre os dois passa pela rede privada. O HTTPS público é o da Railway.
  - **O monitoramento** usa as métricas e os logs da Railway, um alerta de gastos em US$ 15 e um fluxo do GitHub Actions que consulta o `/health` a cada 15 minutos.
  - **As cópias de segurança da Railway** só existem no plano Pro, o que a API informou na configuração. A escolha entre o Pro, uma cópia própria num bucket e ficar sem cópias está em aberto.
  - **A configuração** foi feita pela CLI e pela API da Railway e pela CLI da Vercel, em 02/12/2026, e está registrada em [publicacao.md](publicacao.md), seção 2.6. O `railway.json` foi descontinuado, e o substituto pediria uma dependência nova.
- **O que mudou no motor:**
  - **Onde atende:** a porta e o endereço vêm do ambiente (`PORT`, `ENGINE_HOST`).
  - **O catálogo:** pode morar fora do repositório (`ATLAS_CATALOG_DIR`). Ele é copiado do repositório quando a pasta está vazia ou tem um catálogo mais antigo.
  - **As rotas abertas:** `/live`, nova, serve ao healthcheck do deploy. `/health` passa a responder sem a chave, para o monitor externo. As duas só dizem se o motor, a coleta e o catálogo estão em dia.
  - **A carga inicial:** num banco vazio, o coletor busca os últimos 30 dias antes de começar. Depois da primeira detecção, ele remonta o Arquivo se a versão gravada não for a dos métodos e dados atuais. A primeira carga e a remontagem depois de um merge deixam de ser comandos manuais.
- **Por quê:**
  - **Conta e familiaridade:** você já usa a Railway.
  - **Sem servidor para administrar:** a Railway cuida do HTTPS, dos volumes, das cópias e dos reinícios.
  - **Custo:** pelo consumo medido, cabe nos US$ 5 de uso incluídos no plano Hobby.
- **Medido localmente, com as variáveis da Railway e um banco vazio:**
  - **A carga inicial:** do boot ao Arquivo pronto em 50 s, com 10.747 momentos no Arquivo;
  - **Memória do motor:** de 60 a 130 MB no dia a dia, com um pico de 510 MB por cerca de 20 s na montagem do Arquivo;
  - **A chave:** `/live` e `/health` respondem sem ela, e `/now` pede;
  - **Testes:** os 208 passam, com 6 novos.
- **Custo:**
  - **Estimado antes do deploy,** com medições locais: de US$ 3,50 a 5,00 de uso por mês.
  - **Medido na Railway depois do deploy:** cerca de US$ 7,80 a 9,40 por mês. O motor ocupa de 0,34 a 0,50 GB, e o banco cerca de 0,36 GB.
  - **A fatura do workspace no Hobby,** com os outros projetos, fica em cerca de US$ 12 a 13,50 por mês. Detalhes em [publicacao.md](publicacao.md), seção 2.5.
- **No ar,** em 02/12/2026:
  - o build da Railway usou o Node 22.22.3 e o pnpm 11.24.0;
  - o primeiro boot buscou os 30 dias e montou o Arquivo em 64 s;
  - o site na Vercel lê o motor pela rota `/api/motor`.
- **Revê:**
  - a VPS da proposta e do plano da fase 1;
  - a parte de VPS do guia de publicação da D61;
  - as cópias no R2. O R2 continua previsto para as imagens, os pacotes e as prévias (D52).

### D64. Os textos da interface e o rótulo da categoria

- **Decisão:** sua, em 02/12/2026, sobre a proposta em [revisao/textos.md](revisao/textos.md), com os nomes completos dos tipos.
  - **A categoria.** "Terremotos" fica abaixo de "Atlas", com a marca que o globo desenha em cada terremoto: anel, núcleo e halo, na cor sódio. No celular, "Buscar" desce para baixo dela. As categorias vêm de uma lista (`CATEGORIES` em `identity/words.ts`), pronta para as próximas.
  - **Os tipos.** "Terremoto notável", "Terremoto e réplicas" e "Enxame sísmico" substituem "Notável", "Sequência" e "Enxame". Valem no cartão, nas listas, na Prancha e na imagem de compartilhamento.
  - **O vocabulário.**
    - A interface diz "terremotos", não "tremores", e não fala em "motor".
    - As contagens de lugares usam "acontecimentos sísmicos".
    - "Momento" fica onde um título ao lado explica a palavra.
  - **Os eixos.** A legenda tem um rótulo em maiúsculas e uma explicação em itálico.
    - Em Agora: "A altura das barras indica a magnitude. A cor da faixa mostra o dia e a noite, hora a hora, no centro do que você vê."
    - No eixo dos anos, a explicação diz que as barras em âmbar são os terremotos com sequência de réplicas.
  - **As notas do Arquivo** ficam em "Sobre os dados", fechado por padrão.
- **Por quê:**
  - **A categoria:** quem chegava pela primeira vez não percebia que o Atlas mostra terremotos.
  - **Os tipos:** "Notável" e "Sequência" não diziam o que eram.
  - **O eixo dos anos:** a cor âmbar das barras não tinha explicação.
- **Revê** a legenda do eixo de Agora, da D48.
- **Medido:**
  - os 208 testes passam;
  - a sonda de 10 s, no build de produção e no Chrome sem janela, deu 60 qps em Agora, no Arquivo e com o Japão;
  - no celular, de 320 a 430 px, o rótulo, "Buscar", o botão de volta e os numerais não se sobrepõem.
- **Custo aceito:**
  - **Na coluna de Agora,** cada item ganha uma linha, cerca de 16 px, para o tipo ficar inteiro.
  - **No celular,** a linha de cima do cartão quebra em duas.
- **Fica em aberto:**
  - "Ler a prancha", o termo menos claro para quem chega pela primeira vez;
  - a faixa mais escura antes de 1973 no eixo dos anos, que só "Sobre os dados" explica.
- **Detalhes:** [revisao/textos.md](revisao/textos.md).

### D65. Menos memória no motor e cópias de segurança próprias num bucket

- **Decisão:** sua, em 02/12/2026, sem migrar para o plano Pro.
  - **Três reduções de memória,** medidas uma de cada vez na Railway:
    - o Node direto, sem o pnpm na frente, de 0,408 para 0,212 GB;
    - uma cópia só dos dados de contexto, compartilhada entre o coletor e o servidor, de 0,212 para 0,191 GB;
    - a montagem do Arquivo e a atualização do catálogo num processo à parte. Depois de uma montagem, o motor fica em 0,183 GB, contra 0,209 GB com a montagem dentro do processo.
  - **Cópia diária no bucket `atlas-backups`, da Railway:**
    - o que vai: as capturas novas, o retrato das tabelas `moment` e `moment_revision`, guardando os 14 mais recentes, e o catálogo;
    - o envio é pelo protocolo S3, com a assinatura AWS v4 escrita no motor, conferida contra o exemplo publicado pela AWS;
    - nenhuma dependência nova.
  - **Restauração:** num banco vazio, com `ATLAS_RESTORE`, o motor baixa as capturas, aplica-as, devolve os momentos e traz o catálogo. O comando `restore` faz o mesmo fora do coletor.
  - **O motor publica a partir do `main`.**
- **Por quê:**
  - **As cópias da Railway** só existem no Pro, e você preferiu não mudar de plano.
  - **A memória** era o maior item do custo.
- **A precisão:**
  - os algoritmos são os mesmos;
  - a montagem no processo à parte dá o mesmo Arquivo, com 10.747 momentos;
  - a restauração testada deu um banco idêntico ao que as capturas produzem, com os mesmos 34 momentos da produção.
- **Os custos:**
  - **No processo à parte,** a montagem leva mais tempo, 72,9 s contra 54,7 s, porque o processo novo carrega os dados de novo.
  - **O bucket** custa US$ 0,015 por GB por mês, arredondado para cima.
  - **O uso do Atlas** caiu de cerca de US$ 7,80 a 9,40 para US$ 6,30 a 6,80 por mês.
- **Fica de fora:** a memória do banco, hoje o maior item, de 0,36 a 0,41 GB.
- **Detalhes:** [publicacao.md](publicacao.md), seções 2.3 e 2.5.

## 2026-12-02 · A reconstituição para quem nunca estudou sismologia

### D66. A reconstituição se lê no ritmo das legendas, e cada elemento entra quando é explicado

- **Decisão:**
  - **Legendas como marcos.** Cada capítulo é uma sequência de legendas, e cada legenda fica na tela o tempo de ser lida (1 s mais 1 s a cada 16 letras, entre 4,5 e 10 s). A duração do capítulo é a soma delas.
  - **Ritmo por marcos.** No capítulo das ondas, cada legenda começa no maior de três instantes: o fenômeno que ela explica, uma curva de aceleração de base e o marco anterior somado ao avanço da curva. Nenhuma legenda explica o que ainda não está no globo, e o relógio nunca para. O ritmo por marcos fica no núcleo e serve a outras categorias.
  - **Textos.** As ondas P e S são apresentadas uma de cada vez, com o significado das letras. As estações, as réplicas e o enxame são explicados quando aparecem. A ligação de um tremor a uma sequência é dita como estimativa ("provável réplica"), na reconstituição e nas outras telas. Há textos próprios para foco profundo, profundidade desconhecida, ruptura de 8 ou mais, catálogo antigo, estações que ainda não existiam, sequência em andamento e enxame.
  - **Capítulos.** Antes, O terremoto, As ondas, Réplicas (ou O enxame) e Depois.
  - **Rótulos.** "00:03:47 · após o terremoto" no lugar de "T + 00:03:47". "Reprodução acelerada · 24×" e "Cada segundo da reprodução representa 5 dias" no lugar de "Tempo 24 vezes mais rápido". "Onda P · cerca de 800 km", com o mesmo traço do anel. Os botões passam a "Ver reconstituição", "Explorar o acontecimento" e "Reproduzir novamente".
  - **Nomes das bases na tela.** "Dados observados", "Dados calculados" e "Simulação aproximada". As três bases da D16 continuam as mesmas, só o nome na tela muda.
  - **A contagem de réplicas** passa a ter a base calculada, porque a ligação ao tremor principal vem da janela de Gardner e Knopoff. Método do texto na versão 13, pacote da reconstituição no formato 2.
  - **Leitura em movimento.** A legenda fica sem itálico. A linha das estações usa a letra de rótulo, a 15 px, e tem o espaço reservado. A legenda das bases e as ações aparecem com a cena parada.
- **Corrigido:**
  - **"Fim da reconstituição" antes do terremoto.** Uma reconstituição nova herdava o estado da anterior durante o voo de abertura. Agora ela começa em "Preparando a reconstituição", com os controles desligados.
  - **Relógios diferentes.** O cartão atualizava a cada quadro, e a bandeira do eixo e o relógio do canto a cada 200 ms. A 68 vezes, isso dava até 14 s de diferença. Os três passam a sair do mesmo instante.
  - **Arrastar o eixo soltava a câmera.** Agora só arrastar o globo solta a câmera, como diz a D55.
  - **O enxame era contado como réplicas,** e um momento sem magnitude mínima de contagem ganhava um capítulo de réplicas com o texto quebrado.
- **Por quê:** o pedido de Mariana foi que uma pessoa sem conhecimento prévio acompanhasse a reconstituição e entendesse o que cada elemento mostra e o que é observado ou estimado. Com 19 a 27 s, as explicações passavam mais rápido do que dava para ler.
- **Custo:** a reconstituição passa a durar de 74 s, num terremoto sem réplicas, a 110 s, num grande terremoto antigo com réplicas. Os capítulos continuam navegáveis.
- **Aprovado:** por Mariana, em 02/12/2026, com a duração de 74 a 110 s, sobre as capturas comparativas da interface real.
- **Revê:** a duração e os nomes dos capítulos da D55, o nome das bases na tela da D16 e a linha das estações da D44. Fecha o item em aberto da D64 sobre "Reconstituir" e "Ler a prancha".
- **Detalhes:** [revisao/reconstituicao-narrativa.md](revisao/reconstituicao-narrativa.md) e a ficha 5.9 em [como-funciona.md](como-funciona.md).
