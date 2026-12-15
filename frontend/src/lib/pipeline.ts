import { todayIso } from "./dates";
import { DEFAULT_PROBABILITY, STAGES, isOpen } from "./stages";
import type { Deal, Stage } from "./types";

/** Pure functions for the pipeline board, shared by the board and the optimistic move. */

export type Board = Record<Stage, Deal[]>;

export interface Totals {
  count: number;
  value: number;
  expected: number;
}

function byPosition(a: Deal, b: Deal): number {
  return a.position - b.position || a.id - b.id;
}

export function groupByStage(deals: Deal[]): Board {
  const board = Object.fromEntries(STAGES.map((s) => [s, [] as Deal[]])) as Board;
  for (const deal of deals) board[deal.stage].push(deal);
  for (const stage of STAGES) board[stage].sort(byPosition);
  return board;
}

export function expectedRevenue(deal: Pick<Deal, "value" | "probability">): number {
  return (deal.value * deal.probability) / 100;
}

export function columnTotals(deals: Deal[]): Totals {
  return {
    count: deals.length,
    value: deals.reduce((sum, d) => sum + d.value, 0),
    expected: Math.round(deals.reduce((sum, d) => sum + expectedRevenue(d), 0)),
  };
}

/** Totals over open deals only (R17). */
export function boardTotals(deals: Deal[]): Totals {
  return columnTotals(deals.filter((d) => isOpen(d.stage)));
}

/**
 * The deals after moving one to `index` in the `stage` column, as the server will
 * store them: both columns renumbered 0..n-1, and on a change of stage the new
 * stage's probability (R16), today's close date for Won and Lost (R20) and the
 * lost reason.
 */
export function applyMove(
  deals: Deal[],
  dealId: number,
  stage: Stage,
  index: number,
  lostReason?: string | null,
  today: string = todayIso(),
): Deal[] {
  const moving = deals.find((d) => d.id === dealId);
  if (!moving) return deals;
  const changed = moving.stage !== stage;
  let moved: Deal = { ...moving, stage };
  if (changed) {
    moved = {
      ...moved,
      probability: DEFAULT_PROBABILITY[stage],
      close_date: stage === "won" || stage === "lost" ? today : moving.close_date,
      lost_reason: stage === "lost" ? moving.lost_reason : "",
    };
  }
  if (stage === "lost" && lostReason != null) moved = { ...moved, lost_reason: lostReason.trim() };

  const target = deals.filter((d) => d.stage === stage && d.id !== dealId).sort(byPosition);
  target.splice(Math.max(0, Math.min(index, target.length)), 0, moved);
  const positions = new Map<number, number>();
  target.forEach((d, i) => positions.set(d.id, i));
  if (changed) {
    deals
      .filter((d) => d.stage === moving.stage && d.id !== dealId)
      .sort(byPosition)
      .forEach((d, i) => positions.set(d.id, i));
  }
  return deals.map((d) => {
    const base = d.id === dealId ? moved : d;
    const position = positions.get(d.id);
    return position === undefined || position === base.position ? base : { ...base, position };
  });
}
