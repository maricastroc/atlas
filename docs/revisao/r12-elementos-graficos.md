# Elementos gráficos (R12)

**Aprovada e consolidada em 01/12/2026.**
- **Órbita:** B. Só em Agora, com os últimos 6 minutos da trajetória, o ponto e o nome da estação.
- **Faixa azul:** A, sem faixa.
- **Reconstituição:** B, com uma correção pedida na aprovação. As chegadas às estações são estimadas pela tabela aproximada de tempos de percurso, e não observadas. Por isso a linha diz "Pela estimativa, a onda P já chegou a 3 das 164 estações sismológicas", com a marca de reconstrução aproximada.
- **Marcas de base:** mantidas. A explicação acessível no celular entra na próxima rodada de usabilidade.
- **"Como ler":** adiado, para reavaliar depois das simplificações.
- **A emenda em 180° e os anéis quebrados** ficam como defeitos a resolver antes da publicação.

Antes e depois, na interface real:

![Agora](capturas-onda-3/r12/antes-depois-1-agora.jpg)

![Arquivo](capturas-onda-3/r12/antes-depois-2-arquivo.jpg)

![Momento](capturas-onda-3/r12/antes-depois-3-momento.jpg)

![Reconstituição](capturas-onda-3/r12/antes-depois-4-reconstituicao.jpg)

Safari, sonda de 10 s depois da mudança: Agora a 59,8 quadros por segundo e Arquivo a 58,9, os dois com p95 de 18 ms.

O texto abaixo é a proposta como foi apresentada.

---


01/12/2026. Onda 3, item R12 do [diagnóstico](diagnostico.md). Cada elemento foi avaliado como por alguém que abre o Atlas pela primeira vez, sem conhecer o projeto nem sismologia. O critério:

1. O elemento se explica sozinho?
2. Tem uma finalidade clara?
3. Ajuda a observar o planeta e o momento?

Quando a resposta é não, o elemento sai ou fica mais simples. Não ganha uma explicação a mais.

As alternativas foram montadas no motor real, com chaves temporárias (`?variante=`), e capturadas pelo Chrome do projeto em 1440 × 900. Nada disso está consolidado.

## Resumo

| Elemento | Hoje | Recomendação |
|---|---|---|
| Órbita da Estação Espacial | Linha inteira em Agora, no Arquivo e nos momentos recentes | **B:** só em Agora, e só o trecho recente atrás da estação |
| Faixa azul no anoitecer | Véu azul entre 15° abaixo do horizonte e 3° acima | **A:** tirar |
| Estações na reconstituição | Pontos que acendem, sem nome. "P ≈ 3.200 km · S ≈ 1.800 km · 45 de 156 estações" | **A:** dizer no texto que já existe o que são os pontos e as ondas, sem elemento novo |
| Marcas de base | Um traço curto antes de cada número | **Manter,** com o nome da base ao passar o cursor |
| "Como ler" | Não existe | **Não fazer agora** |
| Emenda em 180° | Linha escura reta no meridiano 180° | Defeito, correção técnica (ver abaixo) |

## 1. Órbita da Estação Espacial

**O que vê quem chega.** Uma linha fina atravessa o globo e passa por cima do texto do cartão ("magnitude 7,7 ou mais num raio..."). Na hora da captura, a estação estava do outro lado do planeta, então nada na tela diz o que é a linha. No Arquivo, que mostra terremotos de 1900 a hoje, a órbita de agora não tem relação com o que se vê.

**Para que serve.** O Atlas mostra o planeta agora. A estação em movimento é um sinal de tempo real e antecipa a categoria das passagens da Estação, prevista para a fase 2. Esse valor só existe em Agora, e só quando se vê a estação.

![Órbita em Agora: hoje, B e C](capturas-onda-3/r12/comparar-1-orbita-agora.jpg)

![Órbita no Arquivo: hoje e sem órbita](capturas-onda-3/r12/comparar-2-orbita-arquivo.jpg)

| Alternativa | Agora | Arquivo |
|---|---|---|
| Hoje | [captura](capturas-onda-3/r12/orbita-hoje-agora.jpg) | [captura](capturas-onda-3/r12/orbita-hoje-arquivo.jpg) |
| A: só em Agora, linha inteira | igual a hoje | [captura](capturas-onda-3/r12/orbita-a-sem-arquivo.jpg) |
| B: só em Agora, trecho recente, ponto e nome | [captura](capturas-onda-3/r12/orbita-b-curta-agora.jpg) | igual a A |
| C: sem órbita até a categoria existir | [captura](capturas-onda-3/r12/orbita-c-sem-agora.jpg) | igual a A |

**Recomendação: B.** Some a linha que cruza o texto e a que não tem sentido fora de Agora. Fica o sinal de tempo real quando ele é legível: o ponto da estação com o nome "Estação Espacial" e um rastro curto que mostra para onde ela vai. Quando a estação está do outro lado, B fica igual a C, como na captura. A captura 06 do Arquivo, na pasta anterior, mostra como fica o ponto com o nome.

## 2. Faixa azul no anoitecer

**O que vê quem chega.** Uma mancha azul e lilás na borda da noite, sobre o Atlântico. No Arquivo, com o globo de lado, ela vira uma faixa clara vertical sobre a África, que parece defeito.

**Para que serve.** Pretendia sugerir o céu do crepúsculo. Mas, vista do espaço, a cor do anoitecer fica no ar, na borda do planeta, e não no chão. O sistema de identidade já diz que não há faixa colorida no terminador.

![Faixa azul: hoje, sem faixa e estreita](capturas-onda-3/r12/comparar-3-faixa-azul.jpg)

| Alternativa | Captura |
|---|---|
| Hoje | [captura](capturas-onda-3/r12/faixa-hoje.jpg) |
| A: sem faixa | [captura](capturas-onda-3/r12/faixa-a-sem.jpg) |
| B: faixa estreita, só nos 7° antes da noite | [captura](capturas-onda-3/r12/faixa-b-estreita.jpg) |

**Recomendação: A.** Sem a faixa, a passagem do dia para a noite continua clara pela luz, pela sombra e pelas luzes das cidades. B quase não muda nada: a borda azul fica um pouco mais fina, mas continua lá.

## 3. Estações e ondas na reconstituição

**O que vê quem chega.** Na reconstituição, os anéis tracejados já têm o nome no globo: "ONDA P ≈ 750 KM", "ONDA S ≈ 400 KM". Pontos pequenos acendem quando a onda chega a eles, e nada no globo diz o que são. No cartão, a linha "P ≈ 750 km · S ≈ 400 km · 3 de 164 estações" repete os anéis em código e não liga as estações aos pontos.

**Para que serve.** Os pontos são estações sismológicas reais. Ver a onda chegar a elas é o que torna a reconstituição uma observação, e não só uma animação. Os pontos ficam, mas precisam ter nome.

![Reconstituição: hoje, A e B](capturas-onda-3/r12/comparar-4-reconstituicao.jpg)

![A linha do cartão ampliada](capturas-onda-3/r12/comparar-4-reconstituicao-detalhe.jpg)

| Alternativa | Linha do cartão | Captura |
|---|---|---|
| Hoje | P ≈ 750 km · S ≈ 400 km · 3 de 164 estações | [captura](capturas-onda-3/r12/replay-hoje.jpg) |
| A: tudo por extenso | Onda P a 750 km · Onda S a 400 km · 3 estações já registraram a onda | [captura](capturas-onda-3/r12/replay-a-texto.jpg) |
| B: só as estações | 3 de 164 estações sismológicas já registraram a onda | [captura](capturas-onda-3/r12/replay-b-so-estacoes.jpg) |

**Recomendação: B.** Os anéis já dizem a distância de cada onda no próprio globo, então a linha do cartão não precisa repetir. Ela passa a dizer só o que falta: o que são os pontos que acendem. Não entra nenhum elemento novo.

Em duas das três capturas, os anéis aparecem quebrados em pedaços. Na outra, inteiros. O código é o mesmo nas três, então isso combina com o que o diagnóstico já apontou no R18, os anéis refeitos a cada quadro. Fica anotado para o R18, fora desta rodada.

## 4. Marcas de base

**O que vê quem chega.** Um traço curto antes de cada número do cartão ("— magnitude"). Ele lê como um enfeite tipográfico, sem atrapalhar. O significado (observado, calculado, reconstrução aproximada) aparece na legenda da reconstituição e na Prancha, em "De onde vem cada coisa".

**Para que serve.** É a decisão D16: todo dado declara a base. Tirar as marcas do cartão enfraqueceria essa promessa justamente onde os números aparecem primeiro.

**Recomendação: manter,** com o nome da base aparecendo ao passar o cursor sobre a marca, como "Observado". Não há mudança visual, por isso não há captura.

## 5. "Como ler"

**A pergunta era** se a interface precisa de um botão "Como ler" com a legenda de todas as marcas. Com as mudanças acima, o que sobra se explica pela posição:
- **Os numerais I, II, III** aparecem na lista e nos mesmos pontos do globo.
- **O "∗"** fica ao lado de "Neste dia".
- **O eixo das décadas** tem a sua legenda desde a onda 1.

Um botão para explicar elementos seria mais um elemento.

**Recomendação: não fazer agora.** Volta a ser considerado se alguém que nunca viu o Atlas, num teste, não entender alguma marca.

## 6. Emenda em 180°

**O que vê quem chega.** Uma linha escura reta, de cima a baixo do globo, no meridiano 180°. Na captura do Mar de Bering, ela passa logo à direita do tremor. Não é dado nenhum: é um defeito da imagem, e não precisa de alternativa visual.

**Teste com tempo fechado.**
- **Hipótese:** a linha vem da interpolação linear das imagens na borda dos ladrilhos em 180°, onde o ladrilho vizinho não entra na conta.
- **Medição:** a mesma cena com a interpolação desligada (`raster-resampling: nearest`).
- **Resultado:** a linha continua igual. Hipótese derrubada.

![Emenda: hoje e sem interpolação](capturas-onda-3/r12/comparar-5-emenda.jpg)
 Capturas [antes](capturas-onda-3/r12/emenda-hoje.jpg) e [depois](capturas-onda-3/r12/emenda-nearest.jpg).

**Decisão:** a emenda continua adiada (D36). O próximo teste, também curto, é descobrir qual das três camadas de imagem desenha a linha: o dia, a base de baixa resolução ou o relevo. Com isso dá para decidir entre trocar a fonte daquela camada ou contornar a borda.

## Para você decidir

1. **Órbita:** B, recomendada; A; ou C.
2. **Faixa azul:** A, sem faixa, recomendada; ou B.
3. **Reconstituição:** B, só as estações por extenso, recomendada; ou A.
4. **Marcas de base:** manter com o nome ao passar o cursor.
5. **"Como ler":** não fazer agora.

Depois da sua escolha, as chaves temporárias de estudo (`r12ShortOrbit`, `r12NoTwilight`, `r12NarrowTwilight`) saem do código, e a alternativa escolhida entra como comportamento normal, com capturas antes e depois e a sonda do Safari.
