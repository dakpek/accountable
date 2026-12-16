import type { KeyboardCoordinateGetter } from "@dnd-kit/core";
import { boardKeyboardCoordinates } from "./keyboard";

type Context = Parameters<KeyboardCoordinateGetter>[1]["context"];

function rect(left: number, top: number, height = 80) {
  return { left, top, width: 200, height, right: left + 200, bottom: top + height };
}

// New holds cards 1 to 3, Qualified holds 4 and 5, Proposal is empty.
const rects = new Map([
  ["new", rect(0, 0, 800)],
  ["qualified", rect(220, 0, 800)],
  ["proposal", rect(440, 0, 800)],
  [1, rect(0, 100)],
  [2, rect(0, 190)],
  [3, rect(0, 280)],
  [4, rect(220, 100)],
  [5, rect(220, 190)],
] as [string | number, ReturnType<typeof rect>][]);

/** Where a key sends card `id`, which is at `at`. */
function go(code: string, id: number, at = rects.get(id)) {
  const event = new KeyboardEvent("keydown", { code, cancelable: true });
  const context = {
    active: { id },
    collisionRect: at ?? null,
    droppableRects: rects,
    droppableContainers: [...rects.keys()].map((key) => ({ id: key })),
  } as unknown as Context;
  const to = boardKeyboardCoordinates(event, {
    active: id,
    currentCoordinates: { x: 0, y: 0 },
    context,
  });
  return { to, handled: event.defaultPrevented };
}

it("goes to the card at the nearest height in the next column", () => {
  expect(go("ArrowRight", 1).to).toEqual({ x: 220, y: 100 });
  expect(go("ArrowRight", 3).to).toEqual({ x: 220, y: 190 });
  expect(go("ArrowLeft", 5).to).toEqual({ x: 0, y: 190 });
});

it("goes to the top of an empty column", () => {
  expect(go("ArrowRight", 4).to).toEqual({ x: 440, y: -10 });
});

it("goes to the next card up or down", () => {
  expect(go("ArrowDown", 1).to).toEqual({ x: 0, y: 190 });
  expect(go("ArrowUp", 3).to).toEqual({ x: 0, y: 190 });
});

it("stays put at the edges of the board and outside it", () => {
  expect(go("ArrowLeft", 1)).toEqual({ to: undefined, handled: true });
  expect(go("ArrowRight", 9, rect(440, 100)).to).toBeUndefined();
  expect(go("ArrowUp", 1).to).toBeUndefined();
  expect(go("ArrowDown", 3).to).toBeUndefined();
  expect(go("ArrowDown", 1, rect(2000, 100)).to).toBeUndefined();
});

it("leaves other keys alone, and does nothing without a card", () => {
  expect(go("KeyA", 1)).toEqual({ to: undefined, handled: false });
  expect(go("ArrowDown", 99)).toEqual({ to: undefined, handled: false });
});
