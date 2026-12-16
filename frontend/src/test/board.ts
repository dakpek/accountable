import { act, fireEvent } from "@testing-library/react";
import { STAGES } from "../lib/stages";
import type { Deal, Stage } from "../lib/types";

/** Helpers for the board's tests: sample deals, a page layout for jsdom, and key presses. */

export function deal(id: number, name: string, stage: Stage, position: number): Deal {
  return {
    id,
    name,
    organization_id: 1,
    organization_name: "Kestrel Capital",
    contact_id: null,
    contact_name: null,
    stage,
    value: 1000 * id,
    probability: 50,
    close_date: "2099-01-31",
    lost_reason: "",
    position,
  };
}

const COLUMN = { width: 200, gap: 20, height: 800 };
const CARD = { top: 100, height: 80, gap: 10 };

/**
 * jsdom has no layout, so every element measures 0 by 0. This lays the board out
 * as the browser does: six columns side by side, with their cards stacked in them.
 */
export function layOutBoard() {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const column = this.closest<HTMLElement>("[data-stage]");
    if (!column) return overlayRect(this);
    const left = STAGES.indexOf(column.dataset.stage as Stage) * (COLUMN.width + COLUMN.gap);
    if (this === column) return new DOMRect(left, 0, COLUMN.width, COLUMN.height);
    const cards = [...column.querySelectorAll("[data-testid=deal-card], [data-testid=drop-line]")];
    const top = CARD.top + cards.indexOf(this) * (CARD.height + CARD.gap);
    return new DOMRect(left, top, COLUMN.width, CARD.height);
  });
}

/** The card being dragged is drawn in an overlay that dnd-kit places with inline styles. */
function overlayRect(element: Element): DOMRect {
  const style = element.parentElement?.style;
  const px = (value?: string) => Number.parseFloat(value ?? "") || 0;
  return new DOMRect(px(style?.left), px(style?.top), px(style?.width), px(style?.height));
}

/** Press a key, then wait as a person would, so dnd-kit measures before the next one. */
export async function press(target: Element, code: string) {
  await act(async () => {
    fireEvent.keyDown(target, { code, key: code === "Space" ? " " : code });
    await new Promise((resolve) => setTimeout(resolve, 60));
  });
}
