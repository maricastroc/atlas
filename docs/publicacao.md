# Publicação

Guia para pôr o Atlas no ar: o site na Vercel, e o motor e o banco na Railway (D63). Escrito em 02/12/2026, antes de publicar.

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
| `ENGINE_URL` | O endereço HTTPS público do motor na Railway, como `https://motor-producao.up.railway.app`, sem barra no fim | Sim. Sem ela, o site procura o motor em `127.0.0.1:4310` e fica sem momentos, Arquivo, reconstituições e imagens de compartilhamento |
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

## 2. O motor e o banco na Railway

Conferido na documentação da Railway em 02/12/2026 (D63). Dois serviços num projeto só:

| Serviço | De onde vem | Volume | Rede |
|---|---|---|---|
| `PostGIS` | A imagem `postgis/postgis:17-3.7`: PostgreSQL 17 e PostGIS 3.7, as mesmas versões do banco local | `/var/lib/postgresql/data` | Só a rede privada |
| `motor` | O repositório `maricastroc/atlas`, ramo `main` | `/data`, com as capturas, o catálogo histórico e o cache do ComCat | Domínio público com HTTPS da Railway, e a rede privada até o banco |

**Onde a configuração mora.** O `railway.json` foi descontinuado, e serviços novos não podem usá-lo. O substituto, um arquivo `.railway/railway.ts`, pede uma biblioteca nova. A configuração foi feita pela CLI e pela API da Railway (seção 2.6), e as tabelas abaixo são a referência dela, campo a campo, também para refazer pelo painel.

**Por que o banco vem de uma imagem.** O PostgreSQL padrão da Railway não tem PostGIS. O modelo de PostGIS da Railway usa o PostgreSQL 16, e o banco local está no 17. A imagem oficial `postgis/postgis:17-3.7` mantém as mesmas versões.

### 2.1 A configuração, campo a campo

**O banco.**
1. Criar um projeto vazio e, nele, **+ New**, **Docker Image**, `postgis/postgis:17-3.7`. Renomear o serviço para `PostGIS`.
2. **Variables:**

| Variável | Valor |
|---|---|
| `POSTGRES_USER` | `atlas` |
| `POSTGRES_DB` | `atlas` |
| `POSTGRES_PASSWORD` | Uma senha gerada com `openssl rand -hex 24` |
| `PGDATA` | `/var/lib/postgresql/data/pgdata` |

3. **Volume:** criar um volume, ligado ao `PostGIS`, montado em `/var/lib/postgresql/data`. O `PGDATA` numa subpasta evita que o PostgreSQL recuse iniciar numa pasta que não está vazia.
4. **Sem domínio público** e sem acesso público. O motor fala com o banco pela rede privada, que não conta como saída de dados.

**O motor.**
1. **+ New**, **GitHub Repo**, `maricastroc/atlas`. Renomear o serviço para `motor`.
2. **Settings:**

| Campo | Valor |
|---|---|
| Root Directory | Vazio, a raiz do repositório. O motor usa `packages/` e `fixtures/` |
| Branch | `main` |
| Custom Build Command | `pnpm --filter @atlas/engine typecheck` |
| Custom Start Command | `pnpm engine collect` |
| Watch Paths | `/apps/engine/**`, `/packages/**`, `/fixtures/**`, `/package.json`, `/pnpm-lock.yaml`, `/pnpm-workspace.yaml`, `/patches/**`, `/.nvmrc` |
| Healthcheck Path | `/live` |
| Restart Policy | Always |
| Networking | **Generate Domain**. A porta vem da variável `PORT`, que a Railway define |

- **O build** só confere os tipos. O motor roda o TypeScript direto no Node, sem compilar.
- **Com os watch paths,** mudanças só no site não reconstroem o motor.

3. **Volume:** criar um volume ligado ao `motor`, montado em `/data`.
4. **Variables:**

| Variável | Valor |
|---|---|
| `DATABASE_URL` | `postgresql://${{PostGIS.POSTGRES_USER}}:${{PostGIS.POSTGRES_PASSWORD}}@${{PostGIS.RAILWAY_PRIVATE_DOMAIN}}:5432/${{PostGIS.POSTGRES_DB}}` |
| `ENGINE_SECRET` | Um segredo gerado com `openssl rand -hex 32`. O mesmo vai para a Vercel |
| `ENGINE_HOST` | `::`, para atender em IPv4 e IPv6 |
| `ATLAS_DATA_DIR` | `/data` |
| `ATLAS_CATALOG_DIR` | `/data/catalog` |
| `RAILPACK_NODE_VERSION` | `22.22.3`, a versão do `.nvmrc`. O `engines` da raiz é uma faixa e poderia levar a uma versão mais nova |
| `ENGINE_USER_AGENT` | Um nome que identifique o Atlas e o endereço público, como as fontes pedem |

**Na Vercel.**
- **`ENGINE_URL`:** o domínio gerado do `motor`, com `https://`.
- **`ENGINE_SECRET`:** o mesmo do motor.
- **Depois:** publicar de novo, porque variáveis novas só valem num deploy novo.

**As duas regiões.** O `motor` e o `PostGIS` devem ficar na mesma região, e de preferência perto da região das funções da Vercel, que aparece nas configurações do projeto dela.

### 2.2 O que o motor faz sozinho

- **No primeiro boot, com o volume vazio,** o motor copia o catálogo histórico do repositório para `/data/catalog`. Depois, mantém o mais novo entre os dois.
- **Com o banco vazio,** ele cria as tabelas, busca os últimos 30 dias do USGS e do EMSC e começa a coletar.
- **20 s depois de começar,** ele roda a detecção. Se o Arquivo não existe, ou foi montado com outros métodos ou outros dados de contexto, o motor o monta de novo, em cerca de 18 s.
- **Por isso, depois de um merge** que muda a versão dos métodos ou dos textos, ninguém precisa rodar `pnpm engine archive`.
- **Uma vez por mês,** ele atualiza o catálogo histórico no volume e remonta o Arquivo (D56). Na primeira vez, o cache do ComCat está vazio, e ele baixa o catálogo inteiro, cerca de 50 MB, em poucos minutos.
- **As rotas `/live` e `/health`** respondem sem a chave. `/live` só diz se o processo e o banco respondem, e serve ao healthcheck do deploy. `/health` diz se a coleta e o catálogo estão em dia. As outras rotas pedem o `x-atlas-key`.

**Medido localmente,** com essas variáveis e um banco vazio:
- do boot ao Arquivo pronto, em 50 s;
- 10.747 momentos no Arquivo e 34 momentos ao vivo;
- `/live` respondeu por IPv4 e IPv6;
- `/now` sem a chave deu 401;
- `/health` passou de 503 a 200 quando a coleta entrou em dia.

### 2.3 Cópias de segurança

**As cópias da Railway exigem o plano Pro.** A documentação não restringe, mas a API respondeu, ao tentar ligar o agendamento em 02/12/2026: "Manual backups and backup schedules are only available for Pro workspaces".

**Sem cópias, o que protege os dados.**
- **As capturas no volume do motor são a fonte de verdade.** Se o banco se perder, `pnpm engine rebuild`, com o coletor parado, refaz as observações a partir delas, e o Arquivo se remonta sozinho no boot seguinte.
- **O que não se refaz:** o histórico dos momentos congelados há mais de 67 dias. O volume das capturas também não tem cópia fora dele.

**As saídas,** em decisão:
- **O plano Pro,** com cópias diárias, semanais e mensais. Para restaurar, basta escolher a data na aba Backups.
- **Uma cópia própria num bucket da Railway,** que o plano Hobby permite.
- **Ficar sem cópias por enquanto.**

### 2.4 Monitoramento

- **Na própria Railway:**
  - as abas Metrics e Logs de cada serviço, com CPU, memória, disco e rede por 30 dias;
  - a política de reinício Always traz o motor de volta depois de uma queda.
- **O healthcheck do deploy** (`/live`) não vigia o serviço depois. A documentação diz que ele só é usado durante o deploy.
- **Disponibilidade:** o fluxo `.github/workflows/engine-health.yml` consulta `/health` a cada 15 minutos.
  - **O endereço** fica na variável `ENGINE_HEALTH_URL` do repositório, fora dos arquivos.
  - **Quando a resposta não é 200,** a execução falha, e o GitHub manda e-mail para quem alterou o agendamento por último.
  - **O que cobre:** o motor fora do ar, a coleta parada e o catálogo atrasado (D50, D56).
  - **Quando começa:** fluxos agendados só rodam no ramo principal, então ele vale depois do merge. O GitHub pode atrasar execuções agendadas em alguns minutos.
- **Gastos:** o workspace tem um alerta por e-mail em US$ 15 no ciclo. Não há limite rígido, que desligaria tudo ao ser atingido.

### 2.5 Custo mensal estimado

**Os preços,** da página de preços da Railway em 02/12/2026:
- **Plano Hobby:** US$ 5 por mês, com US$ 5 de uso incluídos;
- **Memória:** US$ 10 por GB por mês;
- **CPU:** US$ 20 por vCPU por mês;
- **Volume:** US$ 0,15 por GB por mês;
- **Saída de dados:** US$ 0,05 por GB.

A cobrança é pelo uso de fato, por segundo.

**O consumo,** medido localmente em 02/12/2026:
- **O motor:**
  - de 60 a 130 MB de memória no dia a dia, com um pico de cerca de 510 MB durante a montagem do Arquivo;
  - a montagem leva 18 s e acontece depois de deploys que mudam os métodos e uma vez por mês;
  - a memória volta a cerca de 100 MB em menos de um minuto;
  - cerca de 0,9% de um núcleo.
- **O banco,** no Docker local:
  - cerca de 200 MB de memória, contando o cache;
  - cerca de 1% de um núcleo;
  - 100 MB de dados.
- **O volume do motor:**
  - 5 MB depois da carga inicial;
  - as capturas crescem cerca de 2,4 MB por dia;
  - o cache do ComCat soma 50 MB depois da primeira atualização mensal.
- **A saída de dados:**
  - 32 KB por consulta do Agora;
  - de 0,2 a 0,5 MB pelos pontos do Arquivo;
  - cerca de 1,2 MB por momento aberto com a reconstituição.

| Item | Conta | Por mês |
|---|---|---|
| Memória do motor | 0,1 a 0,15 GB × US$ 10 | US$ 1,00 a 1,50 |
| CPU do motor | 0,01 vCPU × US$ 20 | US$ 0,20 |
| Memória do banco | 0,2 a 0,3 GB × US$ 10 | US$ 2,00 a 3,00 |
| CPU do banco | 0,01 vCPU × US$ 20 | US$ 0,20 |
| Volumes | até 0,5 GB no primeiro ano × US$ 0,15 | US$ 0,08 |
| Saída de dados | 1.000 visitas que abrem um momento: cerca de 1,5 GB × US$ 0,05 | US$ 0,08 |
| **Uso total** | | **US$ 3,50 a 5,00** |

**Na fatura:** US$ 5 por mês, o valor do plano Hobby, enquanto o uso ficar abaixo dos US$ 5 incluídos. A estimativa fica no limite. Com 10 mil visitas por mês, a saída de dados sobe para cerca de US$ 0,80, e a fatura para cerca de US$ 6.

**O que não entrou na conta:** o armazenamento das cópias de segurança, que a documentação não precifica, e a Vercel, que tem o plano próprio.

### 2.6 O que foi configurado

Configurado em 02/12/2026 pela CLI da Railway (5.74.0) e pela API dela, e pela CLI da Vercel (59.1.4). Nenhum valor secreto foi gravado no repositório.

**Railway, projeto `atlas`, ambiente `production`, região `us-east4`.**

| Serviço | Configuração |
|---|---|
| `PostGIS` | Imagem `postgis/postgis:17-3.7`. Volume `postgis-volume-5Iqr` em `/var/lib/postgresql/data`. Endereço privado `postgis.railway.internal`. Sem domínio público. Variáveis `POSTGRES_USER`, `POSTGRES_DB`, `POSTGRES_PASSWORD` (gerada na configuração) e `PGDATA` |
| `motor` | Repositório `maricastroc/atlas`, ramo `railway-engine` até o merge do PR #12. Depois, `main`. Build `pnpm --filter @atlas/engine typecheck`, início `pnpm engine collect`, healthcheck `/live` com 300 s, reinício Always e os watch paths da seção 2.1. Volume `motor-volume` em `/data`. Domínio `https://motor-production-3cab7b08.up.railway.app`, na porta 8080. Variáveis da seção 2.1, com o `ENGINE_SECRET` gerado na configuração |

- **Os ajustes de build e deploy** foram aplicados pela mutação `serviceInstanceUpdate` da API, porque o `railway environment edit` respondia "No changes to apply".

**Vercel, projeto `atlas`.**
- **As variáveis:** `ENGINE_URL` e `ENGINE_SECRET` em Production e Preview, com o segredo marcado como sensível. `ENABLE_EXPERIMENTAL_COREPACK` já existia.
- **O Node:** passou de 26.x para 22.x.
- **As funções** ficam em `iad1`, em Washington, perto do motor.
- **A produção** foi publicada de novo, e o endereço é `https://atlas-omega-gold-64.vercel.app`.

**GitHub.** A variável `ENGINE_HEALTH_URL` do repositório, usada pelo fluxo de disponibilidade.

**Validado em 02/12/2026.**
- **O build na Railway:** Node 22.22.3 e pnpm 11.24.0, pelo `.nvmrc` e pelo `packageManager`.
- **O primeiro boot do motor:**
  - o catálogo foi copiado para `/data/catalog`;
  - vieram os 30 dias: 9.636 eventos do USGS e 11.244 do EMSC;
  - 34 momentos ao vivo;
  - o Arquivo, com 10.747 momentos, foi montado em 64 s. Localmente, a montagem leva 18 s.
- **O motor pelo endereço público:**
  - `/live` e `/health` respondem 200 sem a chave;
  - `/now` sem a chave responde 401;
  - com a chave, as rotas respondem em 0,3 a 0,6 s;
  - a primeira chamada, que carrega os dados de contexto, levou 13 s.
- **O site na Vercel:**
  - `/api/motor/now` traz os momentos atuais;
  - a busca acha o Japão, com 869 momentos;
  - a página `/?momento=a-201103110546` chega do servidor com o título;
  - a imagem de compartilhamento sai em PNG;
  - `/api/motor/health` não é repassado.
- **No Chrome sem janela,** o site público mostrou o Agora e o Japão com os dados reais, sem erros no console. As capturas estão em [revisao/capturas-publicacao](revisao/capturas-publicacao/).

![O site público com o Japão escolhido](revisao/capturas-publicacao/producao-japao.jpg)

**Fica para depois do merge do PR #12:**
- trocar o ramo do `motor` para `main`;
- confirmar a primeira execução do fluxo de disponibilidade.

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
