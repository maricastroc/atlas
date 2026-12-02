import type { Basis } from "@atlas/domain";
import { BASIS } from "./words";

export function BasisMark({ basis, hidden = false }: { basis: Basis; hidden?: boolean }) {
  return hidden ? <i className={`basis basis-${basis}`} aria-hidden /> : <i className={`basis basis-${basis}`} role="img" aria-label={BASIS[basis]} />;
}
