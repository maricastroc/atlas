"use client";

import type { MomentPage, ReplayChapter } from "@atlas/domain";
import { BasisMark } from "../../identity/BasisMark";
import type { ServedReplay } from "../data";
import { replayStatLine } from "../replay-text";

interface Props {
  stat: { chapter: ReplayChapter | null; screen: number; reached: number; aftershocks: number; at: number };
  served: ServedReplay | null;
  page: MomentPage;
  zone: string;
}

export function ReplayStat({ stat, served, page, zone }: Props) {
  const line = replayStatLine({ replay: served, ...stat, inherited: page.description.facts.some((fact) => fact.id === "parentMagnitude"), timeZone: zone });
  return (
    <p className="stat" data-on={line !== null}>
      <span>
        {line && <BasisMark basis={line.basis} />}
        {line?.text ?? " "}
      </span>
    </p>
  );
}
