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
  /** Text and thin lines on white. */
  ink: string;
  /** Badge background. */
  pale: string;
}

export const STAGE_STYLE: Record<Stage, Swatch> = {
  new: { label: "New", color: "#118AB2", onColor: "#FFFFFF", ink: "#0E7194", pale: "#DBEDF3" },
  qualified: {
    label: "Qualified",
    color: "#FFC145",
    onColor: "#073B4C",
    ink: "#8A5A00",
    pale: "#FFF6E3",
  },
  proposal: {
    label: "Proposal",
    color: "#F78C6B",
    onColor: "#073B4C",
    ink: "#B4482A",
    pale: "#FEEEE9",
  },
  negotiation: {
    label: "Negotiation",
    color: "#073B4C",
    onColor: "#FFFFFF",
    ink: "#073B4C",
    pale: "#DAE2E4",
  },
  won: { label: "Won", color: "#06D6A0", onColor: "#073B4C", ink: "#057A5B", pale: "#E0F8F1" },
  lost: { label: "Lost", color: "#EF476F", onColor: "#FFFFFF", ink: "#C42850", pale: "#FDE3EA" },
};

export const STATUS_STYLE: Record<Status, Swatch> = {
  lead: { label: "Lead", color: "#FFC145", onColor: "#073B4C", ink: "#8A5A00", pale: "#FFF6E3" },
  qualified: {
    label: "Qualified",
    color: "#118AB2",
    onColor: "#FFFFFF",
    ink: "#0E7194",
    pale: "#DBEDF3",
  },
  customer: {
    label: "Customer",
    color: "#06D6A0",
    onColor: "#073B4C",
    ink: "#057A5B",
    pale: "#E0F8F1",
  },
};

export const STATUSES: Status[] = ["lead", "qualified", "customer"];

export const TYPE_STYLE: Record<AnyActivityType, Swatch> = {
  note: { label: "Note", color: "#073B4C", onColor: "#FFFFFF", ink: "#073B4C", pale: "#DAE2E4" },
  call: { label: "Call", color: "#F78C6B", onColor: "#073B4C", ink: "#B4482A", pale: "#FEEEE9" },
  email: { label: "Email", color: "#118AB2", onColor: "#FFFFFF", ink: "#0E7194", pale: "#DBEDF3" },
  stage_change: {
    label: "Stage change",
    color: "#06D6A0",
    onColor: "#073B4C",
    ink: "#057A5B",
    pale: "#E0F8F1",
  },
};

export const ACTIVITY_TYPES: ActivityType[] = ["note", "call", "email"];

export function isOpen(stage: Stage): boolean {
  return OPEN_STAGES.includes(stage);
}

export function stageLabel(stage: Stage): string {
  return STAGE_STYLE[stage].label;
}
