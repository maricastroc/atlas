import type { Basis, MomentKind, MomentStage } from "@atlas/domain";

export const KIND: Record<MomentKind, string> = { notable: "Notável", sequence: "Sequência", swarm: "Enxame" };
export const STAGE: Record<MomentStage, string> = { candidate: "Candidato", confirmed: "Confirmado", ongoing: "Em andamento", closed: "Encerrado", revised: "Revisado" };
export const BASIS: Record<Basis, string> = { observed: "Observado", calculated: "Calculado", approximate: "Reconstrução aproximada" };
export const NUMERALS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX"];

export function ago(delta: number): string {
  const minutes = Math.round(delta / 60_000);
  if (minutes < 60) return `há ${Math.max(1, minutes)} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `há ${hours} h`;
  const days = Math.round(hours / 24);
  return days === 1 ? "há 1 dia" : `há ${days} dias`;
}
