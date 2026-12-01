import type { Basis, MomentKind, MomentStage } from "@atlas/domain";

export const KIND: Record<MomentKind, string> = { notable: "Notável", sequence: "Sequência", swarm: "Enxame" };
export const STAGE: Record<MomentStage, string> = { candidate: "Candidato", confirmed: "Confirmado", ongoing: "Em andamento", closed: "Encerrado", revised: "Revisado", retired: "Retirado" };
export const BASIS: Record<Basis, string> = { observed: "Observado", calculated: "Calculado", approximate: "Reconstrução aproximada" };
export const NUMERALS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX"];

export { ago } from "../estudo/format";
