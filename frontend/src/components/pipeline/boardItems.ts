import type { ClientRect, UniqueIdentifier } from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";
import { groupByStage } from "../../lib/pipeline";
import { STAGES } from "../../lib/stages";
import type { Deal, Stage } from "../../lib/types";

/** Pure functions for where the cards are during a drag. */

/** The deal ids in each column, in their order on screen. */
export type Items = Record<Stage, number[]>;

export function idsOf(deals: Deal[]): Items {
  const board = groupByStage(deals);
  return Object.fromEntries(STAGES.map((st) => [st, board[st].map((d) => d.id)])) as Items;
}

export function isStage(id: UniqueIdentifier): id is Stage {
  return typeof id === "string" && (STAGES as string[]).includes(id);
}

/** The column that a column or card id belongs to. */
export function containerOf(id: UniqueIdentifier, items: Items): Stage | undefined {
  if (isStage(id)) return id;
  return STAGES.find((st) => items[st].includes(Number(id)));
}

function insertAt(column: number[], index: number, id: number): number[] {
  return [...column.slice(0, index), id, ...column.slice(index)];
}

interface Over {
  id: UniqueIdentifier;
  rect: ClientRect;
}

/** The columns with a card moved into the one it's over, or the same object if it's already there. */
export function moveOver(
  items: Items,
  id: number,
  over: Over,
  translated: ClientRect | null,
): Items {
  const from = containerOf(id, items);
  const to = containerOf(over.id, items);
  if (!from || !to || from === to) return items;
  const target = items[to];
  let index = target.length;
  if (!isStage(over.id)) {
    const below = translated && translated.top > over.rect.top + over.rect.height / 2;
    index = target.indexOf(Number(over.id)) + (below ? 1 : 0);
  }
  return {
    ...items,
    [from]: items[from].filter((x) => x !== id),
    [to]: insertAt(target, index, id),
  };
}

/** The column and place a card lands in when it's dropped. */
export function dropTarget(
  items: Items,
  id: number,
  overId: UniqueIdentifier,
): { stage: Stage; index: number } | undefined {
  const stage = containerOf(overId, items);
  if (!stage) return undefined;
  const column = items[stage];
  const from = column.indexOf(id);
  const overIndex = isStage(overId) ? -1 : column.indexOf(Number(overId));
  // Dropped in another column before a drag-over event put it there.
  if (from < 0) return { stage, index: overIndex < 0 ? column.length : overIndex };
  const landed = overIndex < 0 ? column : arrayMove(column, from, overIndex);
  return { stage, index: landed.indexOf(id) };
}
