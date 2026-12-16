import type { ClientRect, KeyboardCoordinateGetter, UniqueIdentifier } from "@dnd-kit/core";
import { STAGES } from "../../lib/stages";

/**
 * Keyboard moves on the board (R36): Left and Right go to the next column,
 * Up and Down to the next card in the same column. Returns where the dragged
 * card's top-left corner should go.
 */
export const boardKeyboardCoordinates: KeyboardCoordinateGetter = (event, { context }) => {
  const { active, collisionRect, droppableRects, droppableContainers } = context;
  if (!active || !collisionRect) return undefined;
  if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.code)) return undefined;
  event.preventDefault();

  const cx = collisionRect.left + collisionRect.width / 2;
  const cy = collisionRect.top + collisionRect.height / 2;
  const to = (x: number, y: number) => ({
    x: x - collisionRect.width / 2,
    y: y - collisionRect.height / 2,
  });
  const centre = (r: ClientRect) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

  const columns = STAGES.map((stage) => ({ stage, rect: droppableRects.get(stage) })).filter(
    (c): c is { stage: (typeof STAGES)[number]; rect: ClientRect } => !!c.rect,
  );
  const current = columns.findIndex((c) => cx >= c.rect.left - 6 && cx <= c.rect.right + 6);
  if (current < 0) return undefined;

  const cardsIn = (index: number) => {
    const rect = columns[index].rect;
    const cards: ClientRect[] = [];
    droppableContainers.forEach((container) => {
      const id: UniqueIdentifier = container.id;
      if (id === active.id || typeof id === "string") return;
      const r = droppableRects.get(id);
      if (r && centre(r).x >= rect.left && centre(r).x <= rect.right) cards.push(r);
    });
    return cards.sort((a, b) => a.top - b.top);
  };

  if (event.code === "ArrowLeft" || event.code === "ArrowRight") {
    const next = current + (event.code === "ArrowRight" ? 1 : -1);
    if (next < 0 || next >= columns.length) return undefined;
    const cards = cardsIn(next);
    if (cards.length === 0) return to(centre(columns[next].rect).x, columns[next].rect.top + 30);
    const nearest = cards.reduce((best, r) =>
      Math.abs(centre(r).y - cy) < Math.abs(centre(best).y - cy) ? r : best,
    );
    return to(centre(nearest).x, centre(nearest).y);
  }

  const cards = cardsIn(current);
  const target =
    event.code === "ArrowDown"
      ? cards.find((r) => centre(r).y > cy + 2)
      : [...cards].reverse().find((r) => centre(r).y < cy - 2);
  return target ? to(centre(target).x, centre(target).y) : undefined;
};
