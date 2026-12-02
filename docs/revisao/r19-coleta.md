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

## O resto do R19

Os outros pontos do R19 já estavam feitos num commit anterior desta revisão (`d2d991b`), mas o plano ainda os dava como pendentes. Conferi no código e no banco local em 01/12/2026:

| Ponto do diagnóstico | Situação |
|---|---|
| `verify` só conferia o catálogo | Confere o catálogo, as capturas e as revisões. No banco local, os três batem: 21.126 eventos, 38 capturas e 21.150 revisões |
| `report` gravava momentos | Usa a detecção planejada, que só lê momentos. A única escrita possível é criar as tabelas, se faltarem |
| `rebuild` apagava os momentos | Apaga só as observações, as revisões e as capturas, e mantém os momentos; a próxima detecção os reconcilia |
| Dois comandos de escrita ao mesmo tempo | Cada um segura uma trava no Postgres (`pg_try_advisory_lock`); o segundo avisa e sai |

Com isso, o R19 está completo.

## Medido

Os 155 testes passam, 22 deles no motor. As capturas são do Chrome sem janela.
