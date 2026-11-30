# O motor

O motor é um processo Node que busca terremotos no USGS e no EMSC, grava a resposta bruta em disco, normaliza e guarda no Postgres. É a etapa 1 da [fase 1](fase-1.md). Detecção de momentos ainda não existe: entra na etapa 2.

## Como rodar

```bash
pnpm db:up
```

Sobe o Postgres com PostGIS em Docker, só na sua máquina, na porta 54329.

```bash
pnpm engine collect
```

Cria as tabelas se faltarem, começa a coletar e abre o estado em `http://127.0.0.1:4310/status`. Para parar, Ctrl+C.

| Comando | O que faz |
|---|---|
| `pnpm engine collect --once` | Busca cada endpoint uma vez e sai |
| `pnpm engine status` | Quantos eventos, revisões e capturas há, e a última busca de cada endpoint |
| `pnpm engine replay` | Refaz o catálogo só a partir das capturas gravadas, sem banco, e mostra a assinatura. Aceita `--from=AAAA-MM-DD` e `--to=AAAA-MM-DD` |
| `pnpm engine verify` | Compara a assinatura do replay com a do banco. Sai com erro se forem diferentes |
| `pnpm engine rebuild` | Apaga as tabelas de eventos e as reconstrói a partir das capturas gravadas |
| `pnpm engine migrate` | Só aplica as migrações |
| `pnpm db:down` | Desliga o banco. Os dados ficam no volume `atlas-db` |

## O caminho de um dado

1. **Coleta.** Quatro endpoints, cada um no seu ritmo:

   | Fonte | Endpoint | Ritmo | O que traz |
   |---|---|---|---|
   | USGS | `all_hour` | 1 min | Tremores da última hora |
   | USGS | `all_day` | 15 min | Tremores das últimas 24 horas, para pegar revisões |
   | EMSC | `last_hour` | 1 min | Tremores da última hora |
   | EMSC | `last_day` | 15 min | Tremores das últimas 24 horas |

2. **Gravação.** Antes de qualquer processamento, a resposta vai para `var/captures/AAAA-MM-DD/`, comprimida, com uma linha no `index.jsonl` do dia: fonte, endpoint, endereço, instante, código da resposta, tamanho e hash. Corpo igual ao anterior do mesmo endpoint não é gravado de novo; a linha aponta para o arquivo que já existe. A pasta `var/` não vai para o repositório.
3. **Normalização.** Cada fonte vira o mesmo formato de observação: instante, posição, profundidade, magnitude, tipo, lugar, agência, estado da revisão e os extras do USGS (relatos, sinal de tsunami, alerta).
4. **Catálogo.** Uma observação nova abre a revisão 1. Se a fonte muda um campo, abre-se outra revisão, com a lista do que mudou. Uma versão mais antiga do que a guardada é ignorada.
5. **Banco.** Cada captura entra numa transação: a captura, as observações tocadas e as revisões.

Os passos 3 e 4 são funções puras em `packages/domain`, sem rede nem banco. Por isso o replay das capturas dá sempre o mesmo catálogo, e o banco pode ser conferido contra ele.

## O que fica no banco

| Tabela | Conteúdo |
|---|---|
| `capture` | Uma linha por busca, com o hash e o arquivo gravado |
| `observation` | O estado atual de cada evento de cada fonte, com posição geográfica indexada |
| `observation_revision` | Toda revisão, com os campos que mudaram e a captura de onde veio |

Um mesmo terremoto aparece duas vezes, uma por fonte. Juntar as duas é a fusão, que fica para a etapa 2.

## A base de cada coisa

Tudo o que o motor guarda nesta etapa é **observado** (D16): veio de uma fonte, com o instante em que a fonte atualizou, o instante em que buscamos e o estado da revisão. O EMSC não informa estado de revisão no serviço em tempo real, então tudo dele entra como preliminar.

## Limites conhecidos

- **Evento apagado pela fonte.** Os feeds de resumo do USGS só deixam de listar o evento. O motor hoje não percebe a remoção; o evento fica no banco com a data em que foi visto pela última vez.
- **Sem agendador.** O ritmo é um temporizador dentro do processo. O `pg-boss`, previsto no plano, entra quando houver tarefa de verdade, como preencher o arquivo histórico.
- **Sem autenticação na leitura.** O endereço de estado só escuta em `127.0.0.1`.
- **Fontes.** USGS: domínio público. EMSC: CC BY 4.0, exige crédito. Conferido em 30/11/2026.
