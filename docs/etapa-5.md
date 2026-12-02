# Etapa 5: reconstituição

02/12/2026. **Aprovado em 02/12/2026, com todas as recomendações da seção 6 e a busca geográfica logo depois da etapa (D52). Etapa concluída no mesmo dia, do passo 5.0 ao 5.6 (D53 a D60); fechamento em [revisao/etapa-5-fechamento.md](revisao/etapa-5-fechamento.md).** Fecha a primeira categoria, os terremotos, antes da segunda. O plano da fase 1 está em [fase-1.md](fase-1.md), e as pendências conferidas ao fechar a onda 3 estão em [revisao/plano.md](revisao/plano.md).

## Veredito

A reconstituição já funciona: ondas, estações, relógio, câmera e texto. Mas ela se apoia em três pontos frágeis.
- **A tabela de ondas foi escrita de memória.** Ela não leva em conta a profundidade do tremor.
- **A cena não existe fora da tela.** Não dá para guardá-la, linká-la nem transformá-la em imagem.
- **Arrastar o globo congela a onda (O8).**

A proposta conserta esses três pontos e acrescenta o que a fase 1 prometeu e ainda falta:
- os capítulos da reconstituição, incluindo as réplicas no tempo certo;
- o link da cena;
- a imagem de compartilhamento.

**O que não entra:** nenhum dado científico novo além das tabelas de ondas, nenhuma fonte nova e nenhum serviço novo.

## Antes de começar: o corte entre o Arquivo e o ao vivo

Achei este defeito ao conferir as pendências da onda 3.
- **O defeito:** o Arquivo termina no tremor mais antigo do ao vivo. Revisões tardias de tremores de outubro, trazidas pela consulta de atualização do USGS, fizeram esse início recuar de 31/10 para 06/10.
- **O efeito:** no banco local, 17 momentos ficaram fora dos dois lados.
- **A correção:** guardar o início do ao vivo uma vez, na primeira coleta completa, e remontar o Arquivo.
- **O tamanho:** um passo pequeno, com teste. Proponho fazer antes da etapa, como passo 5.0.

## 1. O que já existe

| Peça | Como está | Base declarada |
|---|---|---|
| Botão "Reconstituir" e "Rever" | No cartão do momento | |
| Duração | 19 s na tela. Começa 2 s antes da ruptura, depois o tempo acelera de 6 para 50 vezes. Termina aos 11 min 13 s do tremor, com a onda P a 70° do epicentro | |
| Ondas P e S | Dois círculos que crescem sobre o globo, por uma tabela de tempos de percurso de 0 a 95°, só para a superfície (`packages/core/src/waves.ts`) | Reconstrução aproximada |
| Estações | 164 estações da rede sismográfica global, numa fixture do EarthScope de 2024, que acendem quando a onda P chega pela tabela | Reconstrução aproximada |
| Linha do cartão | "Pela estimativa, a onda P já chegou a N das 164 estações" (D44) | Reconstrução aproximada |
| Legendas | Quatro frases fixas, trocadas por tempo | |
| Relógio e luz | O relógio avança junto, e o dia e a noite são os do instante | Calculado |
| Câmera | Dirigida: recua acompanhando a frente da onda P | |
| Réplicas | Aparecem com o relógio, mas a reconstituição só cobre 11 minutos. Depois dela, o eixo do momento permite arrastar pelos dias | Observado |
| Anéis inteiros | Corrigidos na D49 | |
| Endereço | `?momento=` abre o momento, mas não o instante nem a câmera | |
| Texto do momento | Gravado com as versões dos métodos e dos dados (N12) | |

**Defeitos e lacunas conhecidos:**
- **Arrastar o globo durante a reconstituição** cancela a tarefa inteira (`director.touch`). A onda para no meio (O8).
- **Movimento reduzido:** os voos já são instantâneos, mas a reconstituição continua animada. É item em aberto no [sistema de identidade](identidade/sistema.md).
- **Tremores profundos:** comparada ao iasp91, a tabela atual erra a onda S em até 10 s. Para um tremor a 600 km, a onda P chega de 50 a 67 s antes do que a tabela diz (R11).

## 2. O que precisa ser desenvolvido

| # | Peça | O que muda para quem usa |
|---|---|---|
| 5.0 | Corte entre o Arquivo e o ao vivo | Nada visível. O Arquivo volta a ir até o início do ao vivo |
| 5.1 | Tempos de percurso com profundidade, de origem citável | Ondas e estações corretas em tremores profundos. A base continua aproximada, mas com fonte |
| 5.2 | Roteiro em capítulos, cena como função do tempo, O8 e movimento reduzido | A reconstituição conta antes, ruptura, onda, réplicas e depois. Arrastar não congela nada. Quem pede menos movimento vê os capítulos como quadros |
| 5.3 | Pacote da reconstituição | Nada visível. A cena passa a ter uma versão fixa |
| 5.4 | Link da cena | Um link abre o momento naquele instante, com aquela câmera |
| 5.5 | Imagem de compartilhamento | O link mostra uma imagem do momento quando é colado numa conversa |
| 5.6 | Fechamento | Conferência no celular, sonda de 10 s e lista de revisão |

## 3. Processos determinísticos

Cada um tem entrada e saída definidas, teste e ficha em [como-funciona.md](como-funciona.md), no mesmo formato das fichas da revisão: método, parâmetros com motivo, limites e validação.

| Processo | Novo ou modificado | Entrada → saída | Base (D16) | Validação |
|---|---|---|---|---|
| Tempo de percurso | **Modificado** | Fase (P ou S), distância e profundidade → segundos | Aproximado, com fonte citada | Contra os valores publicados do modelo, em várias profundidades. Contra chegadas observadas pelo USGS em três tremores: um raso, um intermediário e um profundo |
| Chegada às estações | **Modificado** | Epicentro, profundidade e estações → segundos de chegada | Aproximado | Os mesmos três tremores: quantas estações acendem e quando, antes e depois |
| Roteiro | **Novo** | Momento → capítulos, cada um com início, fim e aceleração do tempo | Sem base: é edição, não é dado | Testes de forma: capítulos em ordem, sem buraco, e o de réplicas só quando há réplicas |
| Estado da cena | **Novo**, no lugar do laço atual do diretor | Pacote e instante → relógio, raio das ondas, estações acesas, réplicas visíveis, câmera e legenda | Herda a base de cada dado | Mesmo instante, mesma cena. Arrastar o globo não muda o estado |
| Legendas | **Modificado** | Capítulo e fatos do momento → frase | Herda a base do fato citado | Testes de texto como os da descrição, na versão do método de texto |
| Pacote | **Novo** | Momento, réplicas, estações e versões → JSON com versão de formato | Cada dado com a sua base | Mesma entrada, mesmo pacote byte a byte. Uma versão nova de método muda o pacote |
| Link da cena | **Novo** | Momento, instante e câmera ↔ endereço | | Ida e volta: o endereço lido refaz o mesmo estado |
| Imagem de compartilhamento | **Novo** | Pacote → imagem de 1200 × 630 | A da Prancha, com as marcas de base | Mesmo pacote, mesma imagem. Revisão visual por capturas |

**O que não vira processo novo:**
- **Duração da ruptura.** Calcular a duração pela magnitude seria uma afirmação científica nova, que pede validação contra durações observadas. O capítulo da ruptura marca o começo, sem dizer quanto durou.
- **Ondas de superfície e fases do núcleo.** As ondas ficam nas primeiras chegadas de P e S até onde o modelo as dá sem passar pelo núcleo.

## 4. Ordem, com validação em cada passo

Cada passo termina em algo que você vê, com ficha, decisão registrada, captura do Chrome sem janela e commit. A interface só se consolida depois de proposta visual.

**5.0. Corte entre o Arquivo e o ao vivo.** Feito em 02/12 (D53).
- **Ajuste ao plano:** em vez de guardar o início do ao vivo numa tabela, ele é calculado só com os tremores que chegaram pelos feeds até 31 dias depois de acontecer. O efeito é o mesmo, sem estado novo, e o `rebuild` a partir das capturas chega ao mesmo valor.
- **Teste:** um tremor de 30 dias trazido pelo feed conta. As revisões tardias de 06/10 e 27/10 não contam.
- **Medido no banco local:** 8 observações chegaram mais de 31 dias depois do tremor. O início do ao vivo voltou de 06/10 para 31/10, e o Arquivo, de 12.580 para 12.597 momentos. Nenhum momento do ao vivo é anterior ao corte.

**5.1. Tempos de percurso.** Feito em 02/12 (D54). Ficha 5.6 em [como-funciona.md](como-funciona.md).
- **Resultado da medição:** o servidor FTP da ANU, onde a AUSPASS guarda as tabelas, não responde mais. Mas as mesmas tabelas de Kennett existem em texto nos testes do ObsPy, que as usa para conferir o TauP com tolerância de 0,07 s. O plano A valeu, e o plano B não foi preciso.
- **Validação:** contra as chegadas medidas pelo USGS, a mediana do resíduo ficou entre −0,1 e 0,2 s nos três casos, com 97% a 99% a até 3 s. A tabela antiga errava a mediana em 59,5 s no tremor profundo.
- **Achado para o 5.2:** nas capturas do Mar de Bering aparece uma linha fina e clara, inteira numa versão e em pedaços na outra. Ela não vem da tabela, porque este passo não mexe no desenho. Fica para investigar junto com o roteiro.
- **Plano original:**
  - **Hipótese:** as tabelas publicadas do ak135 podem ser lidas como texto e guardadas como fixture. A [AUSPASS](https://auspass.edu.au/research/ak135/ttables.html), da Universidade Nacional da Austrália, publica as tabelas por profundidade, e o modelo também está disponível em texto ([ak135](https://auspass.edu.au/research/ak135/ak135t.html)).
  - **Medição curta:** ler as tabelas de P e S para quatro profundidades e conferir três valores à mão.
  - **Plano B:** se a leitura não der certo, calcular em TypeScript a partir do modelo ak135, como a fase 1 já previa, testando contra os mesmos valores publicados.
  - **Validação com dado observado:** as chegadas medidas que o USGS publica no registro de cada evento (`phase-data`). É a fonte que o projeto já usa, sem dependência nova.
  - **Entrega:** comparação da tabela antiga com a nova, num tremor raso e num profundo, com capturas dos anéis.

**5.2. Roteiro e cena.** Feito em 02/12 (D55 e D56). Proposta, decisões e capturas em [revisao/etapa-5-roteiro.md](revisao/etapa-5-roteiro.md), ficha 5.9 em [como-funciona.md](como-funciona.md).
- **Aprovado:** cinco capítulos; relógio logarítmico nas réplicas, no lugar dos 3 dias; réplicas recentes com anel e antigas em pontilhado; o eixo como roteiro; 27 s com réplicas e 19 s sem elas.
- **Pedido na aprovação e feito:**
  - o relógio sempre com o tempo desde a ruptura, mais a linha de ritmo;
  - pausar, continuar, voltar e avançar capítulo, e rever, também pela barra de espaço.
- **Profundidade no Arquivo (D56):** o catálogo histórico ganhou a profundidade e a atualização mensal. O Arquivo foi de 12.597 para 10.746 momentos, porque a regra "perto de cidade grande" passou a medir até o foco também ali.
- **Também corrigido:** a linha que cruzava o globo perto de 180°.
- **Plano original:**
  - **Proposta visual primeiro:** capítulos, duração total e o capítulo das réplicas, com capturas da tela real.
  - **Ponto de partida para a proposta:**
    - antes: o lugar no minuto anterior;
    - ruptura;
    - a onda pelo planeta;
    - réplicas: os primeiros 3 dias comprimidos em poucos segundos, só quando houver réplicas;
    - depois: o estado final, com "Ler a prancha" e o link.
  - **Duração:** entre 25 e 35 s no total, contra os 19 s de hoje.
  - **Junto com o roteiro:**
    - O8: a câmera e o relógio viram tarefas separadas, e arrastar cancela só a câmera;
    - movimento reduzido.
  - **Validação:** testes do roteiro e do estado, e uma sonda nova de quadros por segundo durante a reconstituição, no Chrome sem janela.

**5.3. Pacote.** Feito em 02/12 (D57).
- **Resultado:**
  - **A rota:** o motor serve o pacote em `/moments/:id/replay`, e o site toca a reconstituição a partir dele.
  - **Determinismo:** nos quatro momentos de referência, o pacote saiu igual byte a byte em duas leituras e depois de reiniciar o motor.
  - **Os quatro:** Tōhoku 2011, a Bolívia em 1994 (631 km), a sequência do Mar de Bering e Vanuatu (notável sem réplicas).
  - **Cache:** o `ETag` e o 304 funcionam.
- **Plano original:**
  - **Formato:** versão 1, com as versões dos métodos e dos dados, como a descrição gravada já faz.
  - **Validação:** determinismo byte a byte, sobre os momentos de referência:
    - Tōhoku 2011;
    - um tremor profundo;
    - a sequência do Mar de Bering;
    - um notável sem réplicas.

**5.4. Link da cena.** Feito em 02/12 (D58). Proposta e capturas em [revisao/etapa-5-link.md](revisao/etapa-5-link.md), ficha 5.11 em [como-funciona.md](como-funciona.md).
- **Resultado:**
  - `?momento=…&instante=…` abre a reconstituição parada naquele instante, e a câmera entra no link só quando foi movida;
  - "Copiar link" fica nos controles, e o endereço acompanha a cena parada;
  - copiado e aberto de novo, o link volta ao mesmo instante;
  - no celular, os controles cabem numa linha, e o rótulo da onda não cobre mais o cabeçalho.
- **Plano original:**
  - **Formato:** `?momento=…&instante=…`, com a câmera opcional.
  - **Comportamento:** abrir o link pausa a cena naquele instante, e "Rever" continua dali.
  - **Validação:** ida e volta do endereço, e conferência no celular.

**5.5. Imagem de compartilhamento.** Feito em 02/12 (D59). Proposta e capturas em [revisao/etapa-5-imagem.md](revisao/etapa-5-imagem.md), ficha 5.12 em [como-funciona.md](como-funciona.md).
- **Resultado:** uma Prancha de 1200 × 630 gerada pelo próprio Next.js a partir do pacote, com o disco de 28° em volta do epicentro e, com instante no link, aquele ponto da reconstituição. Ela sai igual byte a byte, e a página ganhou as etiquetas de compartilhamento.
- **Fica para a publicação:** conferir a prévia nos aplicativos de mensagem, que só leem endereços públicos.
- **Plano original:**
  - **Proposta visual primeiro**, com as alternativas da decisão 6.
  - **Validação:** a imagem de três momentos, e a prévia do link num leitor de cartões de link.

**5.6. Fechamento.** Feito em 02/12 (D60). Detalhes em [revisao/etapa-5-fechamento.md](revisao/etapa-5-fechamento.md).
- **Resultado:**
  - **A medição pediu a página leve:** num celular com 4G lento, o link deixava a tela preta até os 9 s.
  - **O cartão no HTML:** o servidor passou a mandar o cartão do momento já preenchido, e o texto aparece em 1,1 s. O globo carrega por trás.
  - **Link com instante:** o pacote é pedido junto com o globo, e a cena chega em 13,2 s, contra 21,4 s.
  - **O resto:** a sonda, a reconstituição e a lista de revisão seguem iguais.
- **Plano original:**
  - **Celular:** o link compartilhado aberto num perfil de celular com rede lenta.
  - **Página leve:** a página leve do celular só entra se essa medição pedir (decisão 7).
  - **O resto:** sonda de 10 s, lista de revisão e capturas antes e depois.

## 5. O que serve às próximas categorias

| Serve a todas | Só de terremoto |
|---|---|
| **Roteiro em capítulos:** um tempo de tela ligado ao tempo do acontecimento, com acelerações diferentes por capítulo | Tempos de percurso e o modelo ak135 |
| **Estado da cena como função do tempo:** é o que permite pausar, linkar, gerar imagem e testar | Estações sismográficas |
| **Envelope do pacote:** versão de formato, versões dos métodos e dos dados, fontes e a base de cada dado. Muda só o conteúdo de cada categoria | Réplicas, que viram "eventos ao longo do tempo" no envelope e servem também para a trajetória de um ciclone ou de um voo |
| **Link da cena e imagem de compartilhamento** | |
| **Câmera dirigida e interrompível**, com relógio e câmera separados | |
| **Movimento reduzido** com capítulos em quadros | |
| **Legendas por capítulo,** com a base de cada fato | |
| **Sonda de quadros por segundo** durante a reconstituição | |

**Por que importa:** emergências aéreas, ciclones, auroras e passagens da Estação também são acontecimentos com começo, meio e fim no tempo. Com o roteiro e o pacote genéricos, cada categoria nova traz só o próprio conteúdo e a própria física.

## 6. Decisões que dependem de você

1. **Passo 5.0 antes da etapa.**
   - **Recomendação:** sim, corrigir o corte entre o Arquivo e o ao vivo primeiro.
2. **Origem dos tempos de percurso.**
   - **Opção recomendada:** as tabelas publicadas do ak135 como fixture, interpoladas em distância e profundidade.
   - **Plano B:** calcular em TypeScript a partir do modelo.
   - **Conferência:** a origem é conferida no dia, com uma medição curta.
   - **Fora:** Python e Java, mesmo só para gerar a tabela. As duas linguagens estão fora do projeto.
3. **Validação com as chegadas observadas do USGS (`phase-data`).**
   - **Recomendação:** sim. É a mesma fonte, sem dependência nova.
4. **Direção do roteiro.**
   - **A direção:** cinco capítulos, entre 25 e 35 s, e réplicas comprimindo até 3 dias.
   - **O que aprovar agora:** só a direção. Os detalhes voltam como proposta visual no passo 5.2.
5. **Onde fica o pacote.**
   - **Opção recomendada:** servido pelo motor, com versão e cache, agora. Arquivos no R2 só na publicação.
   - **Alternativa:** gravar no R2 desde já.
6. **Imagem de compartilhamento.**
   - **A. Uma Prancha em imagem**, gerada pelo próprio Next.js, com o mapa desenhado a partir do Natural Earth, que já está no projeto. Sem dependência nova.
   - **B. A fotografia do globo real**, capturada por um Chrome sem janela na VPS e gravada no R2. Exige o Chrome no servidor.
   - **Recomendação provisória:** A, até as capturas da proposta.
7. **Página leve no celular** (texto e imagem primeiro, globo só ao tocar).
   - **Recomendação:** só se a medição do passo 5.6 mostrar o link lento demais.
8. **Sismograma real.**
   - **Recomendação:** continua na etapa 6, fora desta.

## 7. Depois da etapa 5: busca geográfica

Proposta sua, de 02/12/2026. **Desenhada e consolidada no mesmo dia (D62)**, com o contorno do país e a costa de 300 km. Proposta e capturas em [revisao/busca.md](revisao/busca.md).

**Veredito: entra, e cabe nas decisões tomadas.**
- **Não é um quarto estado da tela.** O Arquivo já tem o "neste lugar", escolhido tocando no globo. A busca escolhe o mesmo lugar pelo nome e acrescenta países e mares.
- **Nenhuma fonte nova.** Tudo já está no projeto:
  - os países do Natural Earth, com os limites;
  - os mares do Natural Earth;
  - as 26 mil cidades do GeoNames, com os nomes em português que o texto já usa.

**A parte difícil são os tremores no mar.**
- **O problema:** Tōhoku, Sumatra-Andamã e Valdivia têm o epicentro fora do limite do país. Uma busca "dentro do Japão" pelo contorno deixaria Tōhoku de fora.
- **A saída:** cada momento já tem um país, o da cidade de referência que aparece na linha de cima do cartão. Tōhoku é "Japão", Sumatra é "Indonésia" e Valdivia é "Chile".
- **A proposta:** um país reúne os momentos que o próprio Atlas já atribui a ele. O contorno serve só para enquadrar a câmera.
- **A cobertura:** 78% dos momentos do Arquivo têm país. Os outros, longe de qualquer cidade, aparecem buscando o mar ou o oceano.

**Como funcionaria.**
- **Cabeçalho:** um campo discreto. Ao digitar, aparecem países, mares e cidades.
- **Ao escolher o Japão:**
  - a câmera enquadra o país;
  - o Arquivo filtra os momentos atribuídos a ele;
  - a lista mostra os recentes, da janela do ao vivo, e os maiores desde 1900;
  - magnitude e período combinam com o lugar.
- **Ao escolher uma cidade:** vale o raio de 300 km de hoje.
- **O que muda no motor:**
  - a busca por nome;
  - o filtro por país;
  - o período, que hoje é um modo à parte, passa a combinar com o lugar.

**O que serve às próximas categorias.** O lugar é um filtro de todas: ciclones, voos e passagens da Estação também acontecem em algum país ou mar.

**Decisões suas.**
1. **Ordem:** depois da etapa 5 e antes da segunda categoria (recomendado), ou antes da etapa 5.
2. **O que se busca:** países, mares e oceanos, e cidades (recomendado). Estados e províncias ficam fora, porque exigiriam dados novos.
3. **Pertencer a um país:** pelo país que o Atlas já atribui ao momento (recomendado), ou pelo contorno com uma faixa de mar em volta.
4. **Desenho:** como toda interface, vem com proposta visual e capturas antes de consolidar.

## 8. Riscos

- **As tabelas publicadas podem não sair como texto.** Fica o plano B, que leva mais tempo e precisa de mais teste.
- **Chegadas observadas** só existem para parte dos eventos, e com mais estações nos recentes. A validação usa poucos casos, escolhidos antes da medição.
- **O capítulo das réplicas** pode poluir o globo numa sequência com milhares de réplicas, como Tōhoku. A proposta visual precisa mostrar esse caso.
- **A imagem gerada pelo Next.js** desenha só formas simples. Se o mapa não ficar bom, a decisão 6 volta para você.
