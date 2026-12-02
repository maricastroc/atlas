# Etapa 5, passo 5.5: a imagem de compartilhamento

02/12/2026. **Aprovado sem ajustes e consolidado no mesmo dia (D59),** com as três recomendações:
- a Prancha gerada pelo Next.js;
- o disco de 28° em volta do epicentro;
- com instante no link, a imagem daquele instante.

**Na consolidação, com o build de produção:**
- a imagem saiu igual byte a byte, e idêntica à do desenvolvimento, em 0,09 a 0,25 s;
- os metadados apontam o endereço absoluto da imagem;
- a sonda de 10 s deu 60 quadros por segundo em Agora e no Arquivo.

**Ajuste do build:** o Turbopack avisou que guardar os endereços das fontes num objeto o fazia empacotar o projeto inteiro junto com a rota. As leituras passaram para o ponto de uso, e o aviso sumiu.

As capturas são do Chrome sem janela e estão em [capturas-etapa-5/imagem](capturas-etapa-5/imagem/). A imagem abre em http://localhost:3001/imagem/a-201103110546.

## Resumo

| | A. Prancha gerada pelo Next.js (recomendada) | B. Fotografia do globo real |
|---|---|---|
| O que é | Uma página da Prancha em 1200 × 630, desenhada a partir do pacote da reconstituição | Uma captura do globo da Vigília num Chrome sem janela |
| Dependência nova | Nenhuma. O gerador vem no Next 16 | O Chrome rodando na VPS |
| Tempo por imagem | 0,05 a 0,6 s. A primeira, com o servidor frio, levou 2,3 s | Vários segundos, esperando os ladrilhos |
| Mesma imagem sempre | Sim, byte a byte | Não. Depende dos ladrilhos da NASA na hora |
| Identidade | A Prancha é a página do Atlas, como na D19 | A Vigília é a fotografia, também na D19, mas a captura levaria junto a interface |

![A e B, lado a lado](capturas-etapa-5/imagem/comparar-a-b.jpg)

## 1. A. Prancha gerada pelo Next.js

![Tōhoku, Tōhoku em T + 5 min, Bolívia a 631 km e o Mar de Bering em T + 2 h](capturas-etapa-5/imagem/grade-cartoes.jpg)

**O que ela mostra.**
- **À esquerda,** um disco do globo de 28° em volta do epicentro, uns 3.100 km. Ele tem as cores da Prancha do site: papel, terra clara, oceano acinzentado, litoral em tinta, paralelos e meridianos fracos.
- **No disco:**
  - o epicentro, em vermelho;
  - as réplicas, em pontilhado vermelho, só as já ocorridas no instante da imagem.
- **À direita,** a linha de cima, o título, a abertura e os números: a magnitude e a profundidade. A profundidade não se repete quando a abertura já a diz, como no cartão do site.
- **Com instante no link,** a imagem mostra aquele momento da reconstituição: os anéis das ondas P e S, o relógio, como "T + 00:05:00", e a legenda do capítulo.
- **No rodapé:** a marca e as fontes, "Tremores observados pelo USGS · mapa do Natural Earth". Quando há anéis, também "ondas reconstruídas pelo modelo ak135".

**Como funciona.**
- **A rota:** `/imagem/:id`, com `?instante=` opcional. Ela lê o momento e o pacote da reconstituição no motor, e o gerador do Next.js desenha a imagem.
- **O cache:** o mesmo do pacote. Um dia no Arquivo, uma hora num momento encerrado e um minuto num momento em andamento. Um momento que não existe responde 404.
- **O mapa:** é o Natural Earth que já está no projeto, simplificado em 0,08° por `scripts/land.ts`, num arquivo de 277 KB que só o servidor usa (`apps/web/src/identity/land.json`).
  - A projeção é a mesma vista do globo, centrada no epicentro.
  - O recorte é feito na esfera. Por isso, nada do lado de trás aparece espelhado, e os países que cruzam 180° não se partem.
  - Onde um país sai da vista, o contorno segue a borda do recorte, fora do disco visível.
- **As fontes:** são as mesmas três da identidade, em TTF estático. O gerador do Next.js não lê WOFF2, o formato que o site usa.
  - Vêm do Google Fonts pelo `scripts/fixtures.ts`, com o endereço fixado.
  - Cobertas pelas licenças OFL que já estão no projeto.
  - São 390 KB, também só no servidor.
- **Os metadados:** a página `/?momento=…` ganhou as etiquetas Open Graph e o cartão grande do Twitter/X: título, abertura, imagem de 1200 × 630 e descrição da imagem. Com `&instante=`, a imagem é a daquele instante.

## 2. B. Fotografia do globo real

![A fotografia possível hoje, com a interface](capturas-etapa-5/imagem/alternativa-b-globo-tohoku.png)

- **O que é bonito nela:** a Vigília é a fotografia do Atlas, e a captura mostra isso.
- **O que ela pediria:**
  - um modo de captura sem a interface;
  - o Chrome rodando na VPS, que é uma dependência de servidor;
  - os ladrilhos de dia da NASA na hora de gerar cada imagem, enquanto a cópia no R2 não existe.
- **Ela não sai igual sempre:** a imagem muda conforme os ladrilhos chegam.
- **Recomendação:** guardar como possibilidade para depois da publicação. Pode virar uma segunda imagem, "a fotografia", quando a VPS e o R2 existirem.

## 3. Validação

- **Mesma imagem:** o mesmo pedido gerou a mesma imagem byte a byte.
- **Cabeçalhos:** `image/png` e o cache certo. Momento inexistente responde 404.
- **Leitor de cartões local:**
  - **Como funciona:** uma página monta a prévia só com as etiquetas Open Graph de três links, como fazem os aplicativos de mensagem.
  - **Resultado:** as três imagens chegam em 1200 × 630, com título e descrição certos.
  - **O que falta:** os leitores dos próprios aplicativos só leem endereços públicos. Essa conferência fica para a publicação.
- **Testes:** os 187 passam, com 2 novos para a projeção e o recorte do mapa. Tipos e lint estão limpos.

![Prévias montadas só com as etiquetas da página](capturas-etapa-5/imagem/leitor-de-cartoes.jpg)

## 4. Limites

- **O mapa é um esquema:** o Natural Earth simplificado em 0,08°. Ilhas muito pequenas somem, e o litoral fica mais liso que o do globo.
- **Muitas réplicas se sobrepõem** num ponto só, como em Tōhoku. A imagem mostra a zona, não cada tremor.
- **Num tremor raso,** os anéis só aparecem enquanto cabem no disco de 28°, uns 6 minutos depois da ruptura. Depois, a imagem mostra o relógio e a legenda, sem os anéis.
- **Achado no caminho:** o gerador escolhia a letra errada quando o peso não estava declarado na raiz da imagem. Está corrigido.

## 5. Para você decidir

1. **A Prancha gerada pelo Next.js** (recomendado), ou a fotografia do globo real, que pede o Chrome na VPS.
2. **O disco de 28° em volta do epicentro** (recomendado), ou o hemisfério inteiro, como na Prancha do site. O hemisfério mostra onde no planeta, mas a região do tremor fica pequena numa prévia de 400 px.
3. **Com instante no link, a imagem daquele instante** (recomendado), ou sempre a imagem do momento.
