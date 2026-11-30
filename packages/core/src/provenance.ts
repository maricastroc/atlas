export type DataKind = "real" | "historical" | "modeled" | "synthetic";

export interface Provenance {
  kind: DataKind;
  source: string;
  license: string;
  asOf?: number;
  detail?: string;
}

export function kindLabel(kind: DataKind, time: number, realNow: number): string {
  switch (kind) {
    case "real":
      return "Real";
    case "historical":
      return "Histórico";
    case "modeled":
      return time > realNow ? "Previsto" : "Calculado";
    case "synthetic":
      return "Sintético";
  }
}
