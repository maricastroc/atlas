# Coletor parado sem aviso (R19, parte da coleta)

01/12/2026. Na revisão do R14, o coletor ficou 29 horas parado sem ninguém saber. A tela mostrava "Nenhum momento nas últimas 24 horas", como se o dia estivesse calmo. A aprovação do R14 pediu: "O Atlas precisa distinguir ausência de acontecimentos relevantes de ausência ou desatualização dos dados."

**Por que parou.** O motor que roda aqui é o `pnpm engine serve`, que só lê. A coleta é o `pnpm engine collect`, um processo à parte, e ele não estava no ar. Em produção, o coletor é um processo próprio na VPS. Se ele cair, precisa haver um aviso.

## A regra de atraso

Um endereço da coleta está atrasado quando a última busca bem-sucedida passou de três intervalos dele, com um mínimo de 15 minutos.

| Endereço | Intervalo | Atrasado depois de |
|---|---|---|
| USGS `all_hour`, EMSC `last_hour` | 1 min | 15 min |
| USGS `all_day`, EMSC `last_day` | 15 min | 45 min |
| USGS `updated` (revisões) | 1 h | 3 h |

A regra fica num lugar só (`apps/engine/src/health.ts`) e tem três testes. Os 15 minutos são os mesmos que a tela usa desde o R14 para não chamar de dia calmo um dia sem registros.

## Para quem mantém o motor

- **`GET /health`.** Responde 200 com a coleta em dia e 503 com algum endereço atrasado, com a última busca bem-sucedida de cada um. Serve para um monitor de disponibilidade, que acorda alguém quando o código não é 200.
- **`pnpm engine status`.** Termina com "collection up to date" ou com "COLLECTION LATE", seguido de cada endereço atrasado e há quanto tempo foi a última busca. No segundo caso, sai com código 1, para ser usado num agendador ou num script.

```
COLLECTION LATE
  usgs:all_hour    last success 75 min ago, late after 15 min
  emsc:last_hour   last success 75 min ago, late after 15 min
```

## Na tela

**Sem momento atual (R14).** O cartão diz "Os registros das fontes estão atrasados", com a hora da última busca, e que não dá para dizer se o dia está calmo.

**Com momento atual (novo).**
- **O relógio.** O "● Agora" do relógio do canto afirmava que a tela estava ao vivo. Com os registros atrasados, ele passa a dizer "Últimos registros há 1 h 16 min".
- **O cartão.** O momento continua na tela, porque ele aconteceu. O que muda é que a tela não diz mais que os registros estão ao vivo.

![Relógio com registros atrasados](capturas-onda-3/defeitos/comparar-relogio-atrasado.jpg)

## O que fica do R19

Os outros pontos do R19 no diagnóstico continuam para depois:
- o `verify` conferir também as revisões e a lista de capturas;
- o `report` só ler;
- o `rebuild` sem tocar nos momentos.

A trava de um escritor por vez já existe.

## Medido

Os 155 testes passam, 22 deles no motor. As capturas são do Chrome sem janela.
