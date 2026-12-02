# Etapa 5, passo 5.4: o link da cena

02/12/2026. **Aprovado sem ajustes e consolidado no mesmo dia (D58),** com as três recomendações:
- o instante em segundos desde a ruptura;
- "Copiar link" nos controles, com o endereço acompanhando a cena parada;
- a câmera no link só quando a pessoa moveu o globo.

Na consolidação, a sonda de 10 s no build de produção deu 60 quadros por segundo em Agora, no Arquivo e na reconstituição. As capturas são do Chrome sem janela e estão em [capturas-etapa-5/link](capturas-etapa-5/link/).

## Resumo

| | Hoje | Proposta |
|---|---|---|
| O endereço | `?momento=…` abre o momento | `?momento=…&instante=…` abre a reconstituição parada naquele instante |
| A câmera | Não vai no endereço | Vai só quando a pessoa moveu o globo: `&camera=lon,lat,km,rumo,inclinação` |
| Pegar o link | Não há | "Copiar link" nos controles, e o endereço da página acompanha a cena parada |
| Continuar | | "Continuar" segue dali |

![Links abertos em T + 5 min e T + 15 dias, e no celular](capturas-etapa-5/link/tira-link.jpg)

## 1. O formato

`https://…/?momento=a-201103110546&instante=300`

- **`momento`** é o identificador de sempre.
- **`instante`** são os segundos desde a ruptura, inteiros. Pode ser negativo: `-20` é o minuto antes.
- **Por que segundos desde a ruptura, e não a posição no roteiro:** o tempo do tremor é o dado que o link quer guardar. Se um dia o roteiro mudar de duração, o link continua apontando para o mesmo instante do terremoto.
- **`camera`** vem só quando a pessoa arrastou o globo: longitude e latitude com duas casas, a distância em quilômetros, o rumo e a inclinação. Sem ela, a câmera segue o roteiro.
- **Valores quebrados** são ignorados: um instante que não é número, uma câmera incompleta ou uma latitude impossível.

## 2. Abrir um link

- **A cena para** no instante do link, com "Pausado" na linha de ritmo e "Continuar" no botão. Os anéis, as estações acesas, as réplicas e o contador são os daquele instante.
- **"Continuar"** segue o roteiro dali. A câmera volta a seguir o roteiro.
- **Testado:**
  - Tōhoku em T + 5 min e em T + 15 dias, já no capítulo das réplicas, com 1.758 réplicas no contador;
  - o Mar de Bering em T − 20 s e em T + 10 min, este com a câmera do link.

## 3. Pegar o link

- **"Copiar link"** fica na fila dos controles. Ele copia o endereço da cena naquele instante e muda para "Link copiado" por 2,6 s.
- **Se o navegador não deixar copiar,** aparece "O endereço da página já aponta para esta cena.", e o endereço da página já traz o instante.
- **O endereço da página acompanha a cena parada:** ao pausar, saltar de capítulo ou arrastar o eixo, ele passa a ter o instante. Ao continuar, o instante sai, porque a cena não está mais nele. Ao sair da reconstituição, ele volta a ser só o do momento. Essas trocas não criam entradas no histórico do navegador.
- **Ida e volta,** testada pela área de transferência: a cena em T + 00:12:59, copiada e aberta de novo, volta a T + 00:12:59.

![O botão depois de copiar](capturas-etapa-5/link/link-copiado-detalhe.jpg)

## 4. Celular

- **Com o botão novo,** os controles passavam de uma linha, e o cartão subia demais.
- **No celular,** "‹ Anterior" e "Próximo ›" viram só "‹" e "›", com o nome completo para o leitor de tela, como "Os maiores desde 1900" já vira "Arquivo". Os controles voltam a caber numa linha.
- **Medido:** numa tela de 375 × 667, o cartão começa em 123 px, e o relógio do canto termina em 64 px.
- **Defeito anterior, corrigido de passagem:** o rótulo "Onda P" podia cair em cima do cabeçalho, sobre "Atlas" e a data. Agora ele some enquanto estiver ali, como o R17 fez com os outros rótulos.

## 5. Medido

- **Testes:** os 185 passam, com 3 novos para o formato do link. Tipos e lint estão limpos.
- **A sonda de 10 s,** na consolidação: Agora, Arquivo e reconstituição a 60 quadros por segundo.

## 6. Para você decidir

1. **O instante em segundos desde a ruptura** (recomendado), ou no formato do relógio, como `T+00:05:00`. Este é mais legível, mas fica mais longo e pede codificação no endereço.
2. **"Copiar link" nos controles,** com o endereço da página acompanhando a cena parada (recomendado). A alternativa é só o botão, sem mexer no endereço.
3. **A câmera no link só quando a pessoa moveu o globo** (recomendado), ou sempre.
