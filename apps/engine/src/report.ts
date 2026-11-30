import type { Moment, MomentKind, MomentReason, MomentStage } from "@atlas/domain";
import { RULES } from "@atlas/domain";

const KIND: Record<MomentKind, string> = { notable: "Notável", sequence: "Sequência", swarm: "Enxame" };
const STAGE: Record<MomentStage, string> = { candidate: "candidato", confirmed: "confirmado", ongoing: "em andamento", closed: "encerrado", revised: "revisado" };
const number = (value: number, digits = 0) => value.toLocaleString("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const magnitude = (value: number) => number(value, 1);
const people = (value: number) => (value >= 1_000_000 ? `${number(value / 1_000_000, 1)} milhões de pessoas` : value >= 1000 ? `${number(Math.round(value / 1000))} mil pessoas` : `${number(value)} pessoas`);
const years = (value: number) => (value >= 10 ? `${number(Math.round(value))} anos` : value >= 1 ? `${number(value, 1)} anos` : `${number(Math.max(1, Math.round(value * 12)))} meses`);
const instant = (time: number) => `${new Date(time).toISOString().slice(8, 10)}/${new Date(time).toISOString().slice(5, 7)} ${new Date(time).toISOString().slice(11, 16)}`;

function reason(code: MomentReason, moment: Moment): string {
  const e = moment.evidence;
  if (code === "strong") return `forte (magnitude ${magnitude(moment.anchor.magnitude)})`;
  if (code === "rare") return `raro ali (um assim a cada ${years(e.returnYears!)} na região)`;
  if (code === "exposed") return `perto de gente (${people(e.population!)} a até ${number(e.feltRadiusKm!)} km)`;
  if (code === "sequence") return `sequência (${number(e.aftershocks!)} réplicas, a maior de ${magnitude(e.largestOther!)})`;
  return `enxame (${number(e.peers!)} tremores de ${magnitude(e.peerFloor!)} ou mais em ${number(Math.max(1, Math.round(e.burstHours!)))} h, quando o esperado era ${number(e.expected!, 2)})`;
}

export function reviewReport(moments: readonly Moment[], feed: ReadonlySet<string>, options: { now: number; days: number; events: number; origin: string }): string {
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
    `- ${number(shown.length)} momentos detectados: ${count("notable", shown)} notáveis, ${count("sequence", shown)} sequências e ${count("swarm", shown)} enxames.`,
    `- ${number(inFeed.length)} entrariam no feed, ${number(inFeed.length / options.days, 1)} por dia. O alvo do plano é de 3 a 8 por dia.`,
    "",
    "## Como ler",
    "",
    "- **Feed:** `sim` quando o momento passa da nota mínima e cabe no teto do dia para o tipo.",
    `- **Teto por dia:** ${RULES.perDay.notable} notáveis, ${RULES.perDay.sequence} sequências e ${RULES.perDay.swarm} enxames. Nota mínima de ${number(RULES.minScore, 2)}, que não vale para tremor forte.`,
    "- **Nota:** intensidade × raridade × exposição × confiança, de 0 a 1.",
    "- **Lugar:** é o texto da fonte, ainda em inglês. Os nomes em português entram na etapa 3.",
    "- **O que revisar:** se cada linha merece atenção, se falta algo que você viu no noticiário e se a quantidade por dia está boa.",
    "",
    "## Lista",
    "",
    "| Quando | Tipo | Mag. | Lugar | Por que foi detectado | Nota | Feed | Estágio |",
    "|---|---|---|---|---|---|---|---|",
  ];
  for (const moment of shown) {
    lines.push(
      `| ${instant(moment.anchor.time)} | ${KIND[moment.kind]} | ${magnitude(moment.anchor.magnitude)} | ${(moment.anchor.place ?? "sem nome").replace(/\|/g, "/")} | ${moment.reasons.map((code) => reason(code, moment)).join("; ")} | ${number(moment.score, 2)} | ${feed.has(moment.id) ? "sim" : "não"} | ${STAGE[moment.stage]} |`,
    );
  }
  return `${lines.join("\n")}\n`;
}
