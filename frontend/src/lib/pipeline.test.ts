import { applyMove, boardTotals, columnTotals, groupByStage } from "./pipeline";
import type { Deal, Stage } from "./types";

let nextId = 1;
function deal(
  stage: Stage,
  value: number,
  probability: number,
  position: number,
  name = `d${nextId}`,
): Deal {
  return {
    id: nextId++,
    name,
    organization_id: 1,
    organization_name: "Org",
    contact_id: null,
    contact_name: null,
    stage,
    value,
    probability,
    close_date: "2027-01-31",
    lost_reason: "",
    position,
  };
}

function names(deals: Deal[], stage: Stage): string {
  const column = groupByStage(deals)[stage];
  return column.map((d) => d.name).join("");
}

function sample(): Deal[] {
  nextId = 1;
  return [
    deal("new", 1000, 10, 0, "a"),
    deal("new", 2000, 10, 1, "b"),
    deal("new", 3000, 10, 2, "c"),
    deal("proposal", 10000, 40, 0, "p"),
    deal("proposal", 20000, 50, 1, "q"),
    deal("won", 50000, 100, 0, "w"),
    deal("lost", 7000, 0, 0, "l"),
  ];
}

describe("totals", () => {
  it("adds up a column with its expected revenue", () => {
    const board = groupByStage(sample());
    expect(columnTotals(board.new)).toEqual({ count: 3, value: 6000, expected: 600 });
    expect(columnTotals(board.proposal)).toEqual({ count: 2, value: 30000, expected: 14000 });
    expect(columnTotals([])).toEqual({ count: 0, value: 0, expected: 0 });
  });

  it("counts open deals only on the board", () => {
    expect(boardTotals(sample())).toEqual({ count: 5, value: 36000, expected: 14600 });
  });
});

describe("applying a move", () => {
  it("reorders within a column", () => {
    const deals = sample();
    const c = deals.find((d) => d.name === "c")!;
    const moved = applyMove(deals, c.id, "new", 0);
    expect(names(moved, "new")).toBe("cab");
    expect(groupByStage(moved).new.map((d) => d.position)).toEqual([0, 1, 2]);
    expect(moved.find((d) => d.id === c.id)!.probability).toBe(10);
  });

  it("moves down within a column", () => {
    const deals = sample();
    const a = deals.find((d) => d.name === "a")!;
    expect(names(applyMove(deals, a.id, "new", 2), "new")).toBe("bca");
  });

  it("moves across columns to the right place, with new totals", () => {
    const deals = sample();
    const b = deals.find((d) => d.name === "b")!;
    const moved = applyMove(deals, b.id, "proposal", 1, null, "2026-12-15");
    expect(names(moved, "new")).toBe("ac");
    expect(names(moved, "proposal")).toBe("pbq");
    const board = groupByStage(moved);
    expect(board.new.map((d) => d.position)).toEqual([0, 1]);
    expect(board.proposal.map((d) => d.position)).toEqual([0, 1, 2]);
    expect(moved.find((d) => d.id === b.id)!.probability).toBe(40);
    expect(columnTotals(board.proposal)).toEqual({ count: 3, value: 32000, expected: 14800 });
    expect(columnTotals(board.new)).toEqual({ count: 2, value: 4000, expected: 400 });
    expect(boardTotals(moved)).toEqual({ count: 5, value: 36000, expected: 15200 });
  });

  it("clamps an index past the end", () => {
    const deals = sample();
    const a = deals.find((d) => d.name === "a")!;
    expect(names(applyMove(deals, a.id, "proposal", 99), "proposal")).toBe("pqa");
  });

  it("takes a deal out of the open totals when it moves to Won or Lost", () => {
    const deals = sample();
    const q = deals.find((d) => d.name === "q")!;
    const won = applyMove(deals, q.id, "won", 0, null, "2026-12-15");
    const moved = won.find((d) => d.id === q.id)!;
    expect([moved.probability, moved.close_date]).toEqual([100, "2026-12-15"]);
    expect(boardTotals(won)).toEqual({ count: 4, value: 16000, expected: 4600 });
    const lost = applyMove(deals, q.id, "lost", 1, "Too pricey", "2026-12-15");
    expect(lost.find((d) => d.id === q.id)!.lost_reason).toBe("Too pricey");
    expect(names(lost, "lost")).toBe("lq");
    expect(boardTotals(lost).count).toBe(4);
  });

  it("does not change the input", () => {
    const deals = sample();
    const copy = JSON.parse(JSON.stringify(deals));
    applyMove(deals, deals[0].id, "won", 0);
    expect(deals).toEqual(copy);
  });
});
