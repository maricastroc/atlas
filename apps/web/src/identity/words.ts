import type { Basis, MomentKind, MomentStage } from "@atlas/domain";

export const KIND: Record<MomentKind, string> = { notable: "Terremoto notável", sequence: "Terremoto e réplicas", swarm: "Enxame sísmico" };
export const STAGE: Record<MomentStage, string> = { candidate: "Candidato", confirmed: "Confirmado", ongoing: "Em andamento", closed: "Encerrado", revised: "Revisado", retired: "Retirado" };
export const BASIS: Record<Basis, string> = { observed: "Dados observados", calculated: "Dados calculados", approximate: "Simulação aproximada" };
export const NUMERALS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX"];

export interface Category {
  id: string;
  name: string;
  recent: string;
  unit: { one: string; many: string; none: string };
}

export const CATEGORIES: Category[] = [{ id: "terremotos", name: "Terremotos", recent: "Atividade sísmica recente", unit: { one: "acontecimento sísmico", many: "acontecimentos sísmicos", none: "Nenhum acontecimento sísmico" } }];
export const CATEGORY = CATEGORIES[0]!;

export const countOf = (count: number, category: Category = CATEGORY) => `${count.toLocaleString("pt-BR")} ${count === 1 ? category.unit.one : category.unit.many}`;
