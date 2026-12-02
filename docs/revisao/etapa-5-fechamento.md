# Etapa 5, passo 5.6: fechamento

02/12/2026. **Fechado no mesmo dia. O cartão do momento no HTML (seção 1) foi aprovado e consolidado (D60).** O resto do fechamento está medido. As capturas são do Chrome sem janela e estão em [capturas-etapa-5/fechamento](capturas-etapa-5/fechamento/).

## 1. O link no celular com rede lenta (decisão 7)

**O critério, fixado antes de medir:** se o texto do momento ficar legível em até 3 s, a página leve não entra.

**O perfil:** "4G lento" do Chrome, com:
- 1,6 Mbps de download e 150 ms de latência;
- processador 4 vezes mais lento;
- tela de 390 × 844, com toque;
- cache vazio;
- build de produção.

**Antes:**
- **O texto do momento:** a interface inteira ficava invisível até o globo carregar. A primeira pintura com conteúdo vinha aos 9,0 a 9,4 s, e o título do momento entre 9,1 e 12,6 s.
- **O que pesa:** até o globo ficar pronto, a página baixa de 1,6 a 1,9 MB. Disso, 730 KB são de JavaScript, uns 500 KB de fontes e o resto, da imagem da noite e dos dados.
- **O veredito:** o critério pedia a página leve.

**A proposta (A): o cartão do momento já vem no HTML.**
- O servidor, que já lê o momento para as etiquetas de compartilhamento, manda o cartão pronto: a linha de cima, o título, a abertura e os números.
- No lugar dos botões, o cartão diz "O globo está carregando.".
- Quando o globo fica pronto, o cartão interativo aparece no mesmo lugar, com o mesmo conteúdo, e o provisório some numa transição de 0,5 s.
- A data vem por extenso, e não como "há 2 dias", para o texto do servidor e o do navegador saírem iguais.

**Também:**
- **Pacote junto com o globo:** num link com instante, o site pede o pacote da reconstituição assim que a página abre, junto com o globo, e não depois.
- **Sem voo:** a cena vai direto para o instante, sem o voo de abertura da câmera.

| No celular com 4G lento | Antes | Proposta |
|---|---|---|
| Primeira pintura com conteúdo | 9,0 a 9,4 s | 1,08 a 1,10 s |
| Título do momento legível | 9,1 a 12,6 s | junto com a primeira pintura |
| Globo pronto | cerca de 9 s | cerca de 9 s, por trás do cartão |
| Cena de um link com instante (Tōhoku) | 21,4 s | 13,2 s |

![O celular com 4G lento, 3 s depois de abrir o link](capturas-etapa-5/fechamento/celular-lento-3s.jpg)

**A alternativa (B), a do plano original:** texto primeiro e globo só quando a pessoa toca.
- **O que ganha:** poupa os 1,6 MB de quem só quer ler.
- **O que custa:** um toque a mais para chegar ao globo, que é o meio do Atlas.
- **Por que não recomendo agora:** com o cartão no HTML, quem lê já lê em 1,1 s, e o globo segue carregando por trás. B pode voltar se a medição na publicação mostrar custo de dados alto.

**O que fica de fora:**
- **A tela de Agora,** sem momento no link, continua esperando o globo para aparecer. O pedido era o link compartilhado.
- **As fontes da tela principal** ainda incluem o Bodoni do `/estudo` e o IBM Plex das telas antigas de medição, uns 140 KB que ela não usa. Fica anotado.

## 2. Validação final

- **Testes:** os 187 passam, com tipos e lint limpos.
- **Sonda de 10 s, build de produção:** Agora e Arquivo a 60 quadros por segundo.
- **A reconstituição:** a de Tōhoku e a do Mar de Bering, também a 60.
- **A lista de revisão de 30 dias:** igual à de 30/11.
- **O link com instante:** abriu parado nos pontos certos, e a ida e volta pela área de transferência voltou ao mesmo instante.
- **O console do navegador:** sem erros.

## 3. A etapa 5 inteira

| Passo | O que entrou | Decisão |
|---|---|---|
| 5.0 | O Arquivo vai até o início do ao vivo, sem encolher com revisões tardias | D53 |
| 5.1 | As ondas pelas tabelas do ak135, com a profundidade do foco, validadas contra chegadas medidas pelo USGS | D54 |
| 5.2 | A reconstituição em cinco capítulos, com o relógio do tempo desde a ruptura, a linha de ritmo e os controles. O catálogo histórico ganhou a profundidade e a atualização mensal | D55, D56 |
| 5.3 | O pacote da reconstituição, com versão, servido pelo motor | D57 |
| 5.4 | O link da cena, com o instante e a câmera | D58 |
| 5.5 | A imagem de compartilhamento, uma Prancha gerada pelo Next.js | D59 |
| 5.6 | O cartão do momento no HTML, antes do globo | D60 |

![Hoje e antes, a reconstituição do Mar de Bering](capturas-etapa-5/roteiro/tira-bering.jpg)

**Fica para a publicação:**
- conferir a prévia do link nos aplicativos de mensagem, que só leem endereços públicos;
- o coletor como serviço na VPS e um monitor externo no `/health`;
- a cópia da imagem de dia no R2;
- os pacotes e as imagens no R2, como decidido na D52.

## 4. Para você decidir

1. **O cartão do momento no HTML, com o globo carregando por trás** (recomendado), ou o globo só quando a pessoa toca.
