import {
  DEFAULT_PROBABILITY,
  OPEN_STAGES,
  STAGE_STYLE,
  STAGES,
  STATUS_STYLE,
  TYPE_STYLE,
  isOpen,
  stageLabel,
} from "./stages";

it("orders the stages as the spec does", () => {
  expect(STAGES).toEqual(["new", "qualified", "proposal", "negotiation", "won", "lost"]);
  expect(OPEN_STAGES).toEqual(["new", "qualified", "proposal", "negotiation"]);
  expect(isOpen("won")).toBe(false);
  expect(isOpen("negotiation")).toBe(true);
  expect(stageLabel("negotiation")).toBe("Negotiation");
});

it("uses the default probabilities from R16", () => {
  expect(DEFAULT_PROBABILITY).toEqual({
    new: 10,
    qualified: 20,
    proposal: 40,
    negotiation: 60,
    won: 100,
    lost: 0,
  });
});

it("uses the stage colors from decision 9", () => {
  expect(STAGES.map((s) => STAGE_STYLE[s].color)).toEqual([
    "#118AB2",
    "#FFC145",
    "#F78C6B",
    "#073B4C",
    "#06D6A0",
    "#EF476F",
  ]);
  expect(STAGES.map((s) => STAGE_STYLE[s].label)).toEqual([
    "New",
    "Qualified",
    "Proposal",
    "Negotiation",
    "Won",
    "Lost",
  ]);
});

it("uses the status and type colors from the spec", () => {
  expect(STATUS_STYLE.lead.color).toBe("#FFC145");
  expect(STATUS_STYLE.qualified.color).toBe("#118AB2");
  expect(STATUS_STYLE.customer.color).toBe("#06D6A0");
  expect(TYPE_STYLE.note.color).toBe("#073B4C");
  expect(TYPE_STYLE.call.color).toBe("#F78C6B");
  expect(TYPE_STYLE.email.color).toBe("#118AB2");
});
