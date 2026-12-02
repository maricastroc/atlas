# Opcionais da onda 3 (O1, O2, O3)

01/12/2026. Itens opcionais do [diagnóstico](diagnostico.md). **Aprovados com ajustes e consolidados em 01/12/2026 (D51).** O resto do documento é a proposta como foi apresentada, mantida como registro. As capturas são do Chrome sem janela.

## Consolidação

**O1. Nomes consagrados: 49 nomes.**
- **O critério deixou de ser excludente.** Os 20 maiores e os de 3 mil mortes ou mais continuam como ponto de partida, mas um tremor historicamente reconhecido também pode entrar. Entraram Loma Prieta (1989) e Northridge (1994), que têm título no catálogo do USGS. A lista não foi ampliada além disso.
- **O USGS identifica o evento.** Todo nome aponta para um evento do USGS e para a fonte do nome no USGS.
- **O nome em português vale quando fontes confiáveis o sustentam.** Quatro nomes trocaram, conferidos em 01/12/2026:

| Antes | Agora | Fontes |
|---|---|---|
| O terremoto de Kantō | O grande terremoto de Kantō | Wikipédia em português ("Grande sismo de Kantō") e [Agência Brasil](https://agenciabrasil.ebc.com.br/radioagencia-nacional/geral/audio/2015-09/historia-hoje-saiba-mais-sobre-o-grande-terremoto-japones) |
| O terremoto de Ningxia-Gansu | O terremoto de Haiyuan | Wikipédia em português ("Lista de sismos") e o próprio USGS, na [lista de grandes deslizamentos do século 20](https://www.usgs.gov/programs/landslide-hazards/science/catastrophic-landslides-20th-century-worldwide) |
| O terremoto de Michoacán | O terremoto do México de 1985 | [CNN Brasil](https://www.cnnbrasil.com.br/internacional/terremotos-no-mexico-o-que-a-ciencia-diz-sobre-frequentes-eventos-em-setembro/) e Wikipédia em português, que usa "Sismo da Cidade do México de 1985" |
| O terremoto de Mandalay | O terremoto de Mianmar de 2025 | [CNN Brasil](https://www.cnnbrasil.com.br/internacional/entenda-o-que-agravou-situacao-de-terremoto-em-mianmar-e-tailandia/) e Wikipédia em português ("Sismo em Myanmar em 2025") |

- **Ressalva do México.** As fontes dizem "terremoto de 1985 no México" e "Sismo da Cidade do México de 1985". "O terremoto do México de 1985" é a forma da sua preferência e cabe nas duas.
- **A nota de cada nome declara a base.** Com nome do USGS: "Nome dado pelo USGS ao evento {id} {onde}: {nome}." Com nome em português: "Nome consagrado em português, usado {fontes}. O USGS identifica o evento {id} {onde} como {nome}." O "onde" diz se veio do catálogo, da lista dos 20 maiores, da tabela de terremotos significativos, do ShakeMap Atlas ou do resumo do evento.
- **Conferido no banco:** os 49 nomes casam com um momento do Arquivo, e nenhum nome ou evento se repete.

**O2. Folhear, com volta.**
- Tocar numa linha de "Antes, nesta área" folheia a Prancha, como proposto.
- **Prancha anterior.** Depois de folhear, o topo da Prancha mostra "← Prancha anterior", com o ano e o título de onde a pessoa veio. Tocar nela volta uma página do percurso. O percurso guarda todas as páginas, então dá para voltar quantas vezes for preciso.
- **O voltar do navegador** faz a mesma coisa e continua na Prancha. O avançar refaz o caminho.
- **O percurso termina** quando a pessoa abre outro momento fora da Prancha, volta para Agora ou abre o Arquivo. Fechar a Prancha e abri-la de novo mantém o percurso.
- **Conferido no Chrome sem janela:** Tōhoku, Sanriku e Sendai (1905), e depois a volta até Tōhoku pelo botão e pelo navegador, no computador e no celular.

![Sanriku depois de folhear, com a Prancha anterior no topo](capturas-onda-3/opcionais/o2-anterior-1440.jpg)

![O mesmo no celular](capturas-onda-3/opcionais/o2-anterior-390.jpg)

**O3. Os ícones não voltam.** O código temporário saiu, e o item em aberto do sistema de identidade está fechado.

**Também nesta consolidação.**
- **Lint.** O erro anterior a esta rodada foi corrigido: o relógio local e a montagem da página deixam de ser estado acertado dentro de um efeito.
- **Motor.** A busca por lugar com corte "antes de" tem teste.
- **Versão do texto 11.** As descrições do Arquivo foram refeitas.
- **Sonda de 10 s no Chrome sem janela:** Agora e Arquivo a 60 quadros por segundo. O R18 não entra.

## Resumo

| Item | Recomendação |
|---|---|
| O1. Nomes consagrados | 47 nomes, todos dados pelo USGS, com uma regra declarada |
| O2. "Antes, nesta área" | Três momentos do Arquivo no fim da Prancha. Tocar num deles folheia a Prancha |
| O3. Ícones dos tipos | Não voltam. O item em aberto do sistema de identidade se fecha |

## O1. Nomes consagrados

![Os maiores desde 1900, antes e depois](capturas-onda-3/opcionais/comparar-o1-arquivo.jpg)

![O cartão de 1923](capturas-onda-3/opcionais/comparar-o1-cartao.jpg)

### A regra

**De onde vem o nome.** Sempre do USGS, de uma destas fontes, nesta ordem de preferência:
1. o título do evento no catálogo (ComCat);
2. o nome alternativo na [lista dos 20 maiores desde 1900](https://www.usgs.gov/programs/earthquake-hazards/science/20-largest-earthquakes-world-1900);
3. o lugar na [tabela de terremotos significativos](https://earthquake.usgs.gov/data/comcat/catalog/official/significant_earthquake_magnitudes.pdf), revisada em 2013;
4. o nome no ShakeMap Atlas, que vem no próprio registro do evento;
5. o resumo do evento, que diz, por exemplo, "the M 7.8 Nepal earthquake".

**Quem entra.** Um tremor dos 20 maiores desde 1900, ou um que matou 3 mil pessoas ou mais segundo o USGS. O número de mortes serve só para a escolha e não aparece na tela.

**Um nome, um evento.**
- **Nome repetido.** Quando o USGS dá o mesmo nome a mais de um evento, ele fica só com o maior: Kamchatka fica com 1952, e não com 1923 nem com 2025. O mesmo vale para as Ilhas Curilas (1963), as Ilhas Andreanof (1957) e o Mar de Banda (1938).
- **Momento próprio.** O tremor precisa ser um momento próprio no Arquivo.

**A forma.** "O terremoto de…", como os quatro já aprovados. A palavra "grande" só entra quando o nome usado tem "Great", como em Tōhoku.

**Na tela.**
- O nome vira o título do cartão, da Prancha e das listas.
- A nota "Nome" diz de qual fonte ele veio.
- O Arquivo precisa ser montado de novo (`pnpm engine archive`, uns 15 s).

### Os 20 maiores desde 1900 (17 nomes)

|Ano|Nome proposto|Mag.|Nome no USGS|Fonte do nome|
|---|---|---|---|---|
|1906|O terremoto do Equador e da Colômbia|8,8|1906 Ecuador-Colombia Earthquake|catálogo|
|1922|O terremoto de Atacama|8,5|Atacama, Chile|20 maiores|
|1933|O terremoto de Sanriku|8,4|1933 Sanriku (Sanriku-oki) Earthquake, Japan|catálogo|
|1938|O terremoto do Mar de Banda|8,5|1938 Banda Sea Earthquake|catálogo|
|1946|O terremoto da Ilha Unimak|8,6|The 1946 Unimak Island, Alaska Earthquake|catálogo|
|1950|O terremoto de Assam-Tibete|8,6|1950 Assam-Tibet Earthquake|catálogo|
|1952|O terremoto de Kamchatka|9,0|Kamchatka, Russia|20 maiores|
|1957|O terremoto das Ilhas Andreanof|8,6|Andreanof Islands, Aleutian Islands, Alaska|20 maiores|
|1960|O terremoto de Valdivia|9,5|1960 Great Chilean Earthquake (Valdivia Earthquake)|catálogo|
|1963|O terremoto das Ilhas Curilas|8,5|1963 Kuril Islands Earthquake|catálogo|
|1964|O terremoto do Alasca (já aprovado)|9,2|The 1964 Prince William Sound, Alaska Earthquake|catálogo|
|1965|O terremoto das Ilhas Rat|8,7|1965 Western Aleutian Islands (Hawadax/Rat Islands) Earthquake|catálogo|
|2001|O terremoto de Arequipa|8,4|Arequipa, Peru Earthquake|20 maiores|
|2004|O terremoto de Sumatra-Andamã (já aprovado)|9,1|2004 Sumatra - Andaman Islands Earthquake|catálogo|
|2010|O terremoto de Maule|8,8|2010 Maule, Chile Earthquake|catálogo|
|2011|O grande terremoto de Tōhoku (já aprovado)|9,1|2011 Great Tohoku Earthquake, Japan|catálogo|
|2012|O terremoto da Bacia de Wharton|8,6|2012 Wharton Basin Earthquake|catálogo|

### Com 3 mil mortes ou mais (30 nomes)

|Ano|Nome proposto|Mag.|Nome no USGS|Fonte do nome|Mortes (USGS)|
|---|---|---|---|---|---|
|1906|O terremoto de São Francisco (já aprovado)|7,9|The 1906 San Francisco, California Earthquake|catálogo|3.000|
|1906|O terremoto de Valparaíso|8,2|The 1906 Valparaiso, Chile Earthquake|catálogo|3.882|
|1908|O terremoto de Messina|7,1|The 1908 Messina, Italy Earthquake and Tsunami|catálogo|72.000|
|1920|O terremoto de Ningxia-Gansu|7,9|Ningxia-Gansu, China|tabela de 2013|200.000|
|1923|O terremoto de Kantō|8,0|Kanto, Japan|tabela de 2013|142.800|
|1927|O terremoto de Tango|7,0|Tango, Japan|tabela de 2013|3.020|
|1927|O terremoto de Gansu|7,7|Gansu, China|tabela de 2013|40.900|
|1934|O terremoto de Bihar-Nepal|8,0|1934 Bihar-Nepal Earthquake|catálogo|10.700|
|1939|O terremoto de Erzincan|7,8|Erzincan, Turkey|tabela de 2013|32.700|
|1970|O terremoto de Tonghai|7,1|Tonghai, China|ShakeMap Atlas|15.621|
|1970|O terremoto de Áncash|7,9|Ancash/Chimbote, Peru|ShakeMap Atlas|66.000|
|1974|O terremoto de Pattan|6,2|Pattan, Pakistan|ShakeMap Atlas|5.300|
|1976|O terremoto da Guatemala|7,5|Guatemala|ShakeMap Atlas|23.000|
|1976|O terremoto de Tangshan|7,5|Tangshan, China|tabela de 2013|242.769|
|1978|O terremoto de Tabas|7,4|Tabas, Iran|ShakeMap Atlas|18.220|
|1985|O terremoto de Michoacán|8,0|1985 Michoacan, Mexico Earthquake|catálogo|9.500|
|1988|O terremoto de Spitak|6,8|Spitak, Armenia|tabela de 2013|25.000|
|1990|O terremoto de Rudbar-Manjil|7,4|Rudbar-Manjil, Iran|ShakeMap Atlas|40.000 a 50.000|
|1993|O terremoto de Latur-Killari|6,2|Latur-Killari, India|tabela de 2013|9.748|
|1995|O terremoto de Kobe|6,9|Kobe, Japan|tabela de 2013|5.502|
|1999|O terremoto de Izmit|7,6|Izmit, Turkey|tabela de 2013|17.118|
|2001|O terremoto de Gujarat|7,7|Gujarat, India|tabela de 2013|20.005|
|2003|O terremoto de Bam|6,6|Bam, Iran|ShakeMap Atlas|31.000|
|2005|O terremoto da Caxemira|7,6|Kashmir, Pakistan|ShakeMap Atlas|86.000|
|2006|O terremoto de Yogyakarta|6,3|Yogyakarta, Indonesia|ShakeMap Atlas|5.749|
|2008|O terremoto de Sichuan|7,9|Eastern Sichuan, China|tabela de 2013|69.195|
|2010|O terremoto do Haiti|7,0|Haiti|ShakeMap Atlas|316.000|
|2015|O terremoto do Nepal|7,8|M 7.8 Nepal earthquake|resumo do evento|8.669|
|2023|O terremoto de Kahramanmaraş|7,8|Pazarcik earthquake, Kahramanmaras earthquake sequence|catálogo|50.399|
|2025|O terremoto de Mandalay|7,7|2025 Mandalay, Burma (Myanmar) Earthquake|catálogo|3.791|

**De onde vêm as mortes.**
- **Primeiro, o registro do evento no USGS.**
- **Quando falta, a tabela de 2013.**
- **Tonghai e Tabas:** vêm do [artigo do ShakeMap Atlas](https://earthquake.usgs.gov/static/lfs/data/pager/AllenEtAlAtlas.pdf) (Allen e outros, 2009), que é do USGS.

**Conferido.** Cada nome casa com o momento do Arquivo pela regra de hoje: até 2 minutos, 0,2 de magnitude e 100 km. Os 47 casam, e nenhum nome se repete.

### Nomes que pedem o seu olho

- **Kantō.** Em português, o nome conhecido é "Grande Terremoto de Kantō", mas o USGS diz só "Kanto". Pela regra, fica sem "grande".
- **Ningxia-Gansu.** É o nome do USGS para o tremor que a literatura chama de Haiyuan.
- **Michoacán.** No Brasil, se fala em "terremoto do México de 1985". O USGS diz Michoacán.
- **Mandalay.** Em português, se fala em "terremoto de Mianmar". O USGS diz Mandalay.
- **Rudbar-Manjil e Latur-Killari.** Seguem o nome composto do USGS, como Bihar-Nepal e o já aprovado Sumatra-Andamã.

### Ficaram de fora

| Por quê | Quais |
|---|---|
| Não são momento próprio no Arquivo | Nias, 2005, que está dentro da sequência de Sumatra-Andamã. Christchurch, 2011, que está dentro da sequência de Darfield, de 2010 |
| Não estão no catálogo usado no Arquivo | Agadir, 1960, de magnitude 5,7, e Manágua, 1972 |
| O USGS não dá nome | Quetta, 1935; Chillán, 1939; Ashgabat, 1948; Avezzano, 1915; Khait, 1949 |
| Têm nome, mas não têm número de mortes do USGS | Kangra, 1905; Çaldıran, 1976; El Asnam, 1980; Golfo de Moro, 1976 |
| As duas fontes do USGS discordam | Haicheng, 1975: mais de 2 mil mortes no registro do evento e 10 mil na tabela de 2013 |
| Abaixo de 3 mil mortes | Loma Prieta, Northridge, Chi-Chi, L'Aquila, Palu e Marrocos, em 2023 |
| Nome repetido | Kamchatka, 1923 e 2025; Ilhas Curilas, 1918, 1958, 2006 e 2007; Atka, 1986; Mar de Banda, 1963 |

A alternativa à regra é aceitar também quem tem nome no catálogo do USGS, mesmo com menos de 3 mil mortes. Isso traria Loma Prieta e Northridge, que já têm título no catálogo, e passaria de 47 nomes. Recomendo a regra como está: ela diz por que cada nome entrou.

## O2. "Antes, nesta área" na Prancha

![Prancha de Tōhoku e a de Sanriku, depois de folhear](capturas-onda-3/opcionais/comparar-o2-folhear.jpg)

![No celular](capturas-onda-3/opcionais/comparar-o2-celular.jpg)

**A composição.**
- **Onde fica.** Depois dos números e antes das notas.
- **Título e regra.** O título é "Antes, nesta área". Logo abaixo, a regra numa linha: "Os maiores do Arquivo num raio de 300 km."
- **As linhas.** Três, em ordem de data. Cada uma tem o ano, o título, a magnitude e a distância até o momento aberto.
- **As letras.** As mesmas da Prancha: ano em Fragment Mono, título em Newsreader, números em Archivo Narrow.

**Os três.**
- **Quais entram.** Os três maiores momentos do Arquivo num raio de 300 km, de magnitude 4,5 ou mais e anteriores ao momento aberto.
- **Como são buscados.** Pela busca por lugar que já existe, com um corte novo no motor, `before`. Sem ele, numa área muito ativa como o Japão, os maiores do raio podem ser todos posteriores ao momento.
- **Quando não há nenhum.** A seção não aparece.

**A base.** A magnitude é observada e a distância é calculada. Como nas outras listas, os números da lista não levam a marca da base. A marca está na página de cada momento.

**O caso mais forte é o presente.** Na sequência em andamento no Mar de Bering, a Prancha mostra:
- 1906, magnitude 8,3, a 70 km;
- "O terremoto das Ilhas Rat", de 1965, magnitude 8,7, a 120 km;
- 2014, magnitude 7,9, a 110 km.

É o Arquivo explicando o agora, e é aqui que o O1 e o O2 se somam.

### Tocar numa linha

**A. Folhear (recomendado).**
- **O que acontece.** A Prancha troca para o outro momento e volta ao topo. O globo voa até ele e muda a hora, sem sair da Prancha.
- **Depois.** "Voltar ao globo" leva ao momento novo. O voltar do navegador leva ao anterior, no globo.
- **Medido.** No celular e no computador, a troca acontece sem defeito visível: em 1,5 s o texto já é o novo e o globo está no meio do voo.

**B. Abrir no globo.** É o que o resto da interface faz.
- **O que acontece.** O toque sai da Prancha e mostra o cartão do outro momento.
- **O custo.** Para continuar lendo, a pessoa toca em "Ler a prancha" de novo. São duas transições, cerca de 6 s, para algo que, na leitura, é virar a página.

**Descartado antes da captura: marcar os três no mapa da Prancha.** A Prancha mostra o globo a 19.000 km. Nessa escala, 300 km dão uns 23 px, e as três marcas ficariam em cima da marca do momento.

## O3. Ícones dos tipos de momento

![Lista do Arquivo](capturas-onda-3/opcionais/comparar-o3-arquivo.jpg)

![Cartão no celular](capturas-onda-3/opcionais/comparar-o3-cartao.jpg)

A variante B usa os desenhos da primeira rodada, adaptados às cores de hoje, no tamanho do rótulo (18 px). Ela foi aplicada nos três lugares onde o tipo aparece: a linha de cima do cartão, a coluna de Agora e a lista do Arquivo.

**Recomendação: os ícones não voltam.** Isso fecha o item em aberto do sistema de identidade.
- **Não acrescentam informação.** O tipo já está escrito em todos os lugares onde o ícone entraria.
- **Não distinguem.** Nos 12 maiores do Arquivo, 11 são sequências. O ícone se repete em quase toda linha.
- **Leem como outra coisa.** No tamanho do rótulo, a sequência vira um marcador de lista, e o notável lembra um botão de opção.
- **Custam espaço.** No celular, o ícone empurra o país para uma segunda linha.
- **O globo já faz o papel.** Ele desenha o padrão de cada momento com os próprios tremores: o anel do principal e as réplicas em volta. É esse desenho que tem motivo físico.

## Achado de passagem

O `pnpm --filter @atlas/web lint` falhava num erro anterior a esta rodada: `setMounted(true)` dentro de um efeito, em `Vigilia.tsx` (regra `react-hooks/set-state-in-effect`). Corrigido na consolidação.

## O que foi perguntado

1. **O1:** a regra (20 maiores ou 3 mil mortes, com nome do USGS) e a lista de 47, olhando os nomes marcados acima.
2. **O2:** folhear (recomendado) ou abrir no globo.
3. **O3:** os ícones não voltam (recomendado) ou voltam.
