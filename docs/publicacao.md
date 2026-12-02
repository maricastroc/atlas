# Publicação

Guia para pôr o Atlas no ar: o site na Vercel e o motor numa VPS. Escrito em 02/12/2026, antes de publicar. Nada aqui está no ar ainda.

Termos, versões e telas da Vercel e da VPS mudam. No dia, conferir cada passo na documentação oficial.

## 1. O site na Vercel

Conferido na documentação da Vercel em 02/12/2026.

**O caminho.**
1. **O `main` publica.** As imagens da noite precisam estar nele (D61).
2. **Criar o projeto:** Add New, Project, e importar `maricastroc/atlas` do GitHub.
3. **Configurar** como abaixo e publicar. Depois disso, cada merge no `main` publica sozinho, e cada PR ganha um endereço de prévia.

**Configurações do projeto.**
- **Root Directory:** `apps/web`. O repositório é um monorepo com pnpm, e o site usa `@atlas/core` e `@atlas/domain`, que já estão em `transpilePackages`.
- **Arquivos fora da pasta:** a opção "Include files outside the root directory in the Build Step" precisa continuar ligada, como vem por padrão. O build copia arquivos de `../../fixtures`.
- **Instalação:** pelo pnpm, com o `pnpm-lock.yaml` da raiz. Os comandos de instalação e de build ficam os padrão.
- **A versão do pnpm:**
  - **O projeto** usa pnpm 11.24.0, fixado no `packageManager`, e guarda as versões compartilhadas e o patch do satellite.js no `pnpm-workspace.yaml`.
  - **Sem Corepack,** a Vercel escolhe pnpm 9 ou 10 pelo lockfile, e uma versão diferente pode ler esse arquivo de outro jeito.
  - **Com a variável `ENABLE_EXPERIMENTAL_COREPACK=1`,** a Vercel usa a versão do `packageManager`.
- **Build:** o `build` do próprio `apps/web`, que roda `node scripts/sync-assets.ts` e depois `next build`.
- **Node:** 22.x, em Settings, Build and Deployment, Node.js Version.
  - **Por que 22:** o `.nvmrc` fixa 22.22.3, e o `sync-assets.ts` roda TypeScript direto no Node, o que só funciona a partir da 22.18.
  - **O padrão da Vercel** era 26.x em 02/12/2026.
  - **O `engines` do package.json** pode passar por cima do painel. O do projeto está só na raiz, como `>=22.18.0`, e a documentação não diz qual package.json é lido com o Root Directory em `apps/web`.
- **No primeiro deploy,** conferir no log do build as versões do Node e do pnpm.

**Variáveis de ambiente.**

| Variável | Valor | Precisa? |
|---|---|---|
| `ENGINE_URL` | O endereço HTTPS público do motor, sem barra no fim | Sim. Sem ela, o site procura o motor em `127.0.0.1:4310` e fica sem momentos, Arquivo, reconstituições e imagens de compartilhamento |
| `ENGINE_SECRET` | O mesmo valor do motor | Na prática, sim. Sem ele, o motor atende qualquer pessoa que descubra o endereço |
| `ENABLE_EXPERIMENTAL_COREPACK` | `1` | Sim, para a Vercel instalar com o mesmo pnpm do projeto |

**Antes do motor existir,** o site pode ir ao ar sem `ENGINE_URL` e `ENGINE_SECRET`. Ele mostra o globo com o dia, a noite e a Estação Espacial, sem momentos, Arquivo, busca e reconstituições. Variáveis acrescentadas depois só valem num deploy novo, então, ao ligar o motor, é preciso publicar de novo.

Para gerar o segredo:

```bash
openssl rand -hex 32
```

**O que não precisa.**
- **`ATLAS_BENCH_RECORD`:** a rota de medição se desliga sozinha quando a variável `VERCEL` existe.
- **O endereço do site:** as etiquetas de compartilhamento montam o endereço absoluto a partir de cada pedido.
- **Variáveis para o navegador:** nenhuma. O navegador fala com o motor só pela rota `/api/motor`, que repassa as leituras permitidas com a chave.

**O que o build leva.** O `sync-assets.ts` copia de `fixtures/` para `public/fixtures`:
- os tremores salvos do USGS;
- os elementos da Estação Espacial;
- as estações sísmicas;
- as duas imagens das luzes da noite (Black Marble).

Todos estão no repositório. As imagens da noite entraram de forma provisória, até a cópia no R2 (D61). Se um arquivo faltar, o build só avisa "missing fixture" e segue.

**Se as luzes da noite faltarem,** o globo monta assim mesmo, com o dia, a noite e o crepúsculo. Só somem as cidades acesas e o contorno fraco dos continentes no lado noturno, que vêm da mesma imagem (D61). As estações sísmicas e os elementos da Estação ainda param o globo se faltarem.

## 2. O motor na VPS

**O que ele precisa.**
- **Node 22.22.3,** a versão do `.nvmrc`. Os nomes de países, os números e os fusos do texto vêm do ICU do Node, e o texto gravado guarda a versão usada.
- **Postgres 17 com PostGIS 3,** como em `infra/postgres`. O TimescaleDB, previsto na proposta, ainda não é usado.
- **O repositório com `pnpm install` na raiz.** O motor roda com `pnpm engine collect`, que coleta e serve a API no mesmo processo.

**Variáveis de ambiente.**

| Variável | Valor na VPS |
|---|---|
| `DATABASE_URL` | O Postgres da VPS |
| `ENGINE_SECRET` | O mesmo da Vercel. Com ela definida, todos os pedidos precisam do cabeçalho `x-atlas-key`, inclusive o `/health` |
| `ENGINE_PORT` | A porta da API. Padrão 4310 |
| `ATLAS_DATA_DIR` | Uma pasta fora do repositório, que sobreviva às atualizações. Guarda as capturas brutas, a fonte de verdade do banco (`pnpm engine verify` e `rebuild`), e o cache do catálogo |
| `ENGINE_USER_AGENT` | Como o motor se apresenta ao USGS, ao EMSC e ao ComCat. Padrão `quake-collector/0.1`. Na publicação, um nome que identifique o Atlas e o endereço público |

**Rede.**
- O motor só atende em `127.0.0.1`. A Vercel chega a ele por um proxy reverso com HTTPS na frente da porta 4310.
- Esse proxy é um serviço novo. Ele deve ser escolhido e justificado na publicação, antes de instalar.

**Processo.** O coletor precisa voltar sozinho depois de uma queda ou de um reinício da VPS. O gerenciador de serviços do próprio sistema basta, e também é escolha da publicação.

**Primeira carga, nesta ordem.**
1. `pnpm engine backfill`: busca os últimos 30 dias das duas fontes.
2. `pnpm engine detect`: grava os momentos desse período.
3. `pnpm engine archive`: monta o Arquivo até o início do ao vivo. Precisa vir depois do backfill. Num banco vazio, o Arquivo iria até o fim do catálogo e se sobreporia ao ao vivo (D53).
4. `pnpm engine collect` como serviço.
5. `pnpm engine status`: tem de terminar com código 0.

**Monitor externo.**
- O `/health` responde 200 com a coleta e o catálogo em dia, e 503 com algum atraso (D50, D56).
- Com o `ENGINE_SECRET` definido, o monitor precisa mandar o cabeçalho `x-atlas-key`, ou o `/health` precisa ficar fora da chave. Decidir na publicação.

**Catálogo mensal.** O coletor atualiza o catálogo histórico sozinho, e o arquivo atualizado fica na VPS. No repositório, `fixtures/usgs/history.json.gz` é atualizado a cada publicação (D56).

**Cópias de segurança no R2.**
- **As capturas brutas em `ATLAS_DATA_DIR`:** são o mais importante, porque o banco se refaz a partir delas.
- **O banco:** guarda os momentos, as revisões e o Arquivo.

## 3. O que vai para o R2

| O quê | Hoje | Depois |
|---|---|---|
| Luzes da noite (Black Marble 2016) | No repositório, provisoriamente (D61) | No R2. O `loadNightLights` passa a ler de lá, e `fixtures/imagery/` volta ao `.gitignore` |
| Imagem de dia | Os ladrilhos do GIBS da NASA, direto no navegador | Uma cópia no R2 |
| Pacotes da reconstituição e imagens de compartilhamento | Gerados na hora, com cache | No R2, como decidido na D52 |

## 4. Conferências depois de publicar

- **A prévia do link** no WhatsApp, no Telegram e no iMessage. Os leitores desses aplicativos só leem endereços públicos (D59).
- **O celular com 4G lento** no endereço público, para decidir se a página leve, com o globo só depois de um toque, volta (D60).
- **A sonda de 10 s** no endereço público: Agora, Arquivo e uma reconstituição.
- **Um iPhone real,** que ainda falta medir.
