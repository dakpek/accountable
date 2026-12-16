import { containerOf, dropTarget, idsOf, isStage, moveOver, type Items } from "./boardItems";
import { deal } from "../../test/board";

const items: Items = {
  new: [1, 2, 3],
  qualified: [4, 5],
  proposal: [],
  negotiation: [],
  won: [],
  lost: [],
};

function rect(top: number) {
  return { top, left: 0, width: 200, height: 80, right: 200, bottom: top + 80 };
}

it("lists each column's ids by position", () => {
  const ids = idsOf([deal(1, "b", "new", 1), deal(2, "a", "new", 0), deal(3, "c", "won", 0)]);
  expect(ids).toEqual({ ...items, new: [2, 1], qualified: [], won: [3] });
});

it("tells columns from cards and finds a card's column", () => {
  expect(isStage("won")).toBe(true);
  expect(isStage("archived")).toBe(false);
  expect(isStage(1)).toBe(false);
  expect(containerOf("won", items)).toBe("won");
  expect(containerOf(5, items)).toBe("qualified");
  expect(containerOf(99, items)).toBeUndefined();
});

describe("moving over another column", () => {
  it("goes above a card when it's over the top half, and below it otherwise", () => {
    const above = moveOver(items, 1, { id: 4, rect: rect(100) }, rect(110));
    expect(above).toMatchObject({ new: [2, 3], qualified: [1, 4, 5] });
    const below = moveOver(items, 1, { id: 4, rect: rect(100) }, rect(150));
    expect(below).toMatchObject({ new: [2, 3], qualified: [4, 1, 5] });
    expect(moveOver(items, 1, { id: 4, rect: rect(100) }, null).qualified).toEqual([1, 4, 5]);
  });

  it("goes last when it's over the column itself", () => {
    const moved = moveOver(items, 1, { id: "qualified", rect: rect(0) }, rect(0));
    expect(moved.qualified).toEqual([4, 5, 1]);
  });

  it("changes nothing in its own column or over something unknown", () => {
    expect(moveOver(items, 1, { id: 3, rect: rect(0) }, null)).toBe(items);
    expect(moveOver(items, 1, { id: 99, rect: rect(0) }, null)).toBe(items);
    expect(moveOver(items, 99, { id: "won", rect: rect(0) }, null)).toBe(items);
  });
});

describe("dropping", () => {
  it("takes the place of the card it's dropped on", () => {
    expect(dropTarget(items, 1, 3)).toEqual({ stage: "new", index: 2 });
    expect(dropTarget(items, 3, 1)).toEqual({ stage: "new", index: 0 });
  });

  it("keeps its place when it's dropped on itself or on its column", () => {
    expect(dropTarget(items, 2, 2)).toEqual({ stage: "new", index: 1 });
    expect(dropTarget(items, 2, "new")).toEqual({ stage: "new", index: 1 });
  });

  it("lands in another column even if no drag-over came first", () => {
    expect(dropTarget(items, 1, 5)).toEqual({ stage: "qualified", index: 1 });
    expect(dropTarget(items, 1, "qualified")).toEqual({ stage: "qualified", index: 2 });
  });

  it("goes nowhere over something unknown", () => {
    expect(dropTarget(items, 1, 99)).toBeUndefined();
  });
});
