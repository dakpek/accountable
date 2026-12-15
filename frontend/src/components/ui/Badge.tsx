import { STAGE_STYLE, STATUS_STYLE, TYPE_STYLE, type Swatch } from "../../lib/stages";
import type { AnyActivityType, Stage, Status } from "../../lib/types";
import s from "./ui.module.css";

export function Badge({ swatch, label }: { swatch: Swatch; label?: string }) {
  return (
    <span className={s.badge} style={{ background: swatch.pale, color: swatch.ink }}>
      <span className={s.badgeDot} style={{ background: swatch.color }} aria-hidden />
      {label ?? swatch.label}
    </span>
  );
}

export function StageBadge({ stage }: { stage: Stage }) {
  return <Badge swatch={STAGE_STYLE[stage]} />;
}

export function StatusBadge({ status }: { status: Status }) {
  return <Badge swatch={STATUS_STYLE[status]} />;
}

export function TypeBadge({ type }: { type: AnyActivityType }) {
  return <Badge swatch={TYPE_STYLE[type]} />;
}

export function LateBadge() {
  return <span className={s.late}>Late</span>;
}
