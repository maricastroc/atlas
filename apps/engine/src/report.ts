import type { Moment, MomentKind, MomentReason, MomentStage } from "@atlas/domain";
import { CLUSTERING, HISTORY, RULES } from "@atlas/domain";

const KIND: Record<MomentKind, string> = { notable: "Notável", sequence: "Sequência", swarm: "Enxame" };
const STAGE: Record<MomentStage, string> = { candidate: "candidato", confirmed: "confirmado", ongoing: "em andamento", closed: "encerrado", revised: "revisado", retired: "retirado" };
const number = (value: number, digits = 0) => value.toLocaleString("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const magnitude = (value: number) => number(value, 1);
const people = (value: number) => (value >= 1_000_000 ? `${number(value / 1_000_000, 1)} ${value < 2_000_000 ? "milhão" : "milhões"} de pessoas` : value >= 1000 ? `${number(Math.round(value / 1000))} mil pessoas` : `${number(value)} pessoas`);
const years = (value: number) => (value >= 10 ? `${number(Math.round(value))} anos` : value >= 1 ? `${number(value, 1)} anos` : `${number(Math.max(1, Math.round(value * 12)))} meses`);
const instant = (time: number) => `${new Date(time).toISOString().slice(8, 10)}/${new Date(time).toISOString().slice(5, 7)} ${new Date(time).toISOString().slice(11, 16)}`;

function reason(code: MomentReason, moment: Moment): string {
  const e = moment.evidence;
  if (code === "strong") return `forte (magnitude ${magnitude(moment.anchor.magnitude)})`;
  if (code === "rare") return `raro ali (${e.historyCount ? number(e.historyCount) : "nenhum"} de ${magnitude(e.historyMagnitude!)} ou mais a até ${number(HISTORY.radiusKm)} km desde ${new Date(e.historySince!).getUTCFullYear()}, um a cada ${years(e.returnYears!)} ou mais)`;
  if (code === "exposed") return `perto de cidade grande (uma de ${people(e.cityPopulation!)} a ${number(e.cityDistanceKm!)} km do foco)`;
  if (code === "significant") {
    const parts = [e.significance ? `significância ${number(e.significance)}` : null, e.feltReports ? `${number(e.feltReports)} relatos` : null, e.pagerLevel ? `alerta PAGER ${["amarelo", "laranja", "vermelho"][e.pagerLevel - 1]}` : null];
    return `significativo para o USGS (${parts.filter(Boolean).join(", ")})`;
  }
  if (code === "sequence") return `sequência (${number(e.aftershocks!)} réplicas de ${number(CLUSTERING.countFloor, Number.isInteger(CLUSTERING.countFloor) ? 0 : 1)} ou mais${e.smallerAftershocks ? ` e ${number(e.smallerAftershocks)} menores` : ""}, a maior de ${magnitude(e.largestOther!)})`;
  return `enxame (${number(e.peers!)} tremores de ${magnitude(e.peerFloor!)} ou mais em ${number(Math.max(1, Math.round(e.burstHours!)))} h, quando o esperado era ${number(e.expected!, 2)})`;
}

const row = (moment: Moment, feed: ReadonlySet<string>) =>
  `| ${instant(moment.anchor.time)} | ${KIND[moment.kind]} | ${magnitude(moment.anchor.magnitude)} | ${(moment.anchor.place ?? "sem nome").replace(/\|/g, "/")} | ${[...moment.reasons.map((code) => reason(code, moment)), ...(moment.evidence.parentTime !== undefined ? [`réplica do ${magnitude(moment.evidence.parentMagnitude!)} de ${new Date(moment.evidence.parentTime).toISOString().slice(0, 10).split("-").reverse().join("/")}`] : [])].join("; ")} | ${number(moment.score, 2)} | ${feed.has(moment.id) ? "sim" : "não"} | ${STAGE[moment.stage]} |`;

export function reviewReport(
  moments: readonly Moment[],
  feed: ReadonlySet<string>,
  options: { now: number; days: number; events: number; origin: string; withheld?: readonly Moment[]; retired?: readonly Moment[] },
): string {
  const recent = (moment: Moment) => moment.anchor.time >= options.now - options.days * 86_400_000;
  const withheld = (options.withheld ?? []).filter(recent).sort((a, b) => b.anchor.time - a.anchor.time);
  const retired = (options.retired ?? []).filter(recent).sort((a, b) => b.anchor.time - a.anchor.time);
  const shown = moments.filter((moment) => moment.anchor.time >= options.now - options.days * 86_400_000).sort((a, b) => b.anchor.time - a.anchor.time);
  const inFeed = shown.filter((moment) => feed.has(moment.id));
  const count = (kind: MomentKind, list: readonly Moment[]) => list.filter((moment) => moment.kind === kind).length;
  const lines: string[] = [
    "# Momentos dos últimos 30 dias, para revisão",
    "",
    `Gerado pelo motor em ${new Date(options.now).toISOString().slice(0, 16).replace("T", " ")} UTC. Origem dos dados: ${options.origin}. Horas em UTC.`,
    "",
    "## Em números",
    "",
    `- ${number(options.events)} terremotos depois de juntar as duas fontes.`,
    `- ${number(shown.length)} momentos publicáveis: ${count("notable", shown)} notáveis e ${count("sequence", shown)} sequências.`,
    `- ${number(inFeed.length)} entrariam no feed, ${number(inFeed.length / options.days, 1)} por dia. A quantidade é resultado dos critérios, não um alvo.`,
    `- ${number(withheld.length)} enxames candidatos, fora da publicação enquanto o método é revisto. Estão na lista à parte.`,
    "",
    "## Como ler",
    "",
    "- **Feed:** `sim` quando o momento passa da nota mínima e cabe no teto do dia para o tipo.",
    `- **Teto por dia:** ${RULES.perDay.notable} notáveis, ${RULES.perDay.sequence} sequências e ${RULES.perDay.swarm} enxames. Nota mínima de ${number(RULES.minScore, 2)}, que não vale para tremor forte.`,
    "- **Nota:** intensidade × raridade × exposição × confiança, de 0 a 1.",
    "- **Lugar:** é o texto da fonte, em inglês. O nome em português está na página de cada momento.",
    "- **O que revisar:** se cada linha merece atenção, se falta algo que você viu no noticiário e se a quantidade por dia está boa.",
    "",
    "## Lista",
    "",
    "| Quando | Tipo | Mag. | Lugar | Por que foi detectado | Nota | Feed | Estágio |",
    "|---|---|---|---|---|---|---|---|",
  ];
  for (const moment of shown) lines.push(row(moment, feed));
  const header = ["| Quando | Tipo | Mag. | Lugar | Por que foi detectado | Nota | Feed | Estágio |", "|---|---|---|---|---|---|---|---|"];
  lines.push("", "## Enxames candidatos, não publicados", "", "A detecção de enxames está suspensa até o método ser revisto (R8 no diagnóstico). Estes grupos seriam enxames pela regra atual. O maior tremor de cada um ainda pode aparecer acima como notável.", "");
  if (withheld.length) lines.push(...header, ...withheld.map((moment) => row(moment, new Set())));
  else lines.push("Nenhum.");
  if (retired.length) {
    lines.push("", "## Momentos retirados nesta rodada", "", "Momentos que deixaram de existir porque o grupo mudou. Cada um aponta para o momento que ficou com os tremores dele.", "");
    for (const moment of retired) lines.push(`- ${instant(moment.anchor.time)}, ${KIND[moment.kind]} de ${magnitude(moment.anchor.magnitude)} em ${moment.anchor.place ?? "sem nome"}: ${moment.replacedBy ? `agora em \`${moment.replacedBy}\`` : "nenhum momento ficou com os tremores"}.`);
  }
  return `${lines.join("\n")}\n`;
}
