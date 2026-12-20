import type { ActivityType, AnyActivityType, Stage, Status } from "./types";

/** Mirror of backend/accountable/stages.py. */
export const STAGES: Stage[] = ["new", "qualified", "proposal", "negotiation", "won", "lost"];
export const OPEN_STAGES: Stage[] = ["new", "qualified", "proposal", "negotiation"];
export const FUNNEL_STAGES: Stage[] = ["new", "qualified", "proposal", "negotiation", "won"];

export const DEFAULT_PROBABILITY: Record<Stage, number> = {
  new: 10,
  qualified: 20,
  proposal: 40,
  negotiation: 60,
  won: 100,
  lost: 0,
};

export interface Swatch {
  label: string;
  /** Solid fill: bars, column headers, dots. */
  color: string;
  /** Text on a solid fill. */
  onColor: string;
  /** Text and thin lines on panels. */
  ink: string;
  /** Badge background. */
  pale: string;
}

/** The token family in styles/tokens.css a swatch takes its colors from, so it follows the mode. */
type Hue = "--sea" | "--marigold" | "--coral" | "--cerulean" | "--raspberry" | "--swatch-midnight";

const ON_COLOR: Record<Hue, string> = {
  "--sea": "var(--on-bright)",
  "--marigold": "var(--on-bright)",
  "--coral": "var(--on-bright)",
  "--cerulean": "var(--on-strong)",
  "--raspberry": "var(--on-strong)",
  "--swatch-midnight": "var(--on-swatch-midnight)",
};

function swatch(label: string, hue: Hue): Swatch {
  return {
    label,
    color: `var(${hue})`,
    onColor: ON_COLOR[hue],
    ink: `var(${hue}-ink)`,
    pale: `var(${hue}-pale)`,
  };
}

export const STAGE_STYLE: Record<Stage, Swatch> = {
  new: swatch("New", "--cerulean"),
  qualified: swatch("Qualified", "--marigold"),
  proposal: swatch("Proposal", "--coral"),
  negotiation: swatch("Negotiation", "--swatch-midnight"),
  won: swatch("Won", "--sea"),
  lost: swatch("Lost", "--raspberry"),
};

export const STATUS_STYLE: Record<Status, Swatch> = {
  lead: swatch("Lead", "--marigold"),
  qualified: swatch("Qualified", "--cerulean"),
  customer: swatch("Customer", "--sea"),
};

export const STATUSES: Status[] = ["lead", "qualified", "customer"];

export const TYPE_STYLE: Record<AnyActivityType, Swatch> = {
  note: swatch("Note", "--swatch-midnight"),
  call: swatch("Call", "--coral"),
  email: swatch("Email", "--cerulean"),
  stage_change: swatch("Stage change", "--sea"),
};

export const ACTIVITY_TYPES: ActivityType[] = ["note", "call", "email"];

export function isOpen(stage: Stage): boolean {
  return OPEN_STAGES.includes(stage);
}

export function stageLabel(stage: Stage): string {
  return STAGE_STYLE[stage].label;
}
