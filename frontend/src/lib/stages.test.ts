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

it("uses the stage colors from decision 9, as tokens", () => {
  expect(STAGES.map((s) => STAGE_STYLE[s].color)).toEqual([
    "var(--cerulean)",
    "var(--marigold)",
    "var(--coral)",
    "var(--swatch-midnight)",
    "var(--sea)",
    "var(--raspberry)",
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

it("gives each swatch the ink, tint and text color of its own token family", () => {
  expect(STAGE_STYLE.new).toEqual({
    label: "New",
    color: "var(--cerulean)",
    onColor: "var(--on-strong)",
    ink: "var(--cerulean-ink)",
    pale: "var(--cerulean-pale)",
  });
  expect(STAGE_STYLE.qualified.onColor).toBe("var(--on-bright)");
  expect(STAGE_STYLE.negotiation).toEqual({
    label: "Negotiation",
    color: "var(--swatch-midnight)",
    onColor: "var(--on-swatch-midnight)",
    ink: "var(--swatch-midnight-ink)",
    pale: "var(--swatch-midnight-pale)",
  });
  expect(STAGE_STYLE.lost.onColor).toBe("var(--on-strong)");
});

it("uses the status and type colors from the spec, as tokens", () => {
  expect(STATUS_STYLE.lead.color).toBe("var(--marigold)");
  expect(STATUS_STYLE.qualified.color).toBe("var(--cerulean)");
  expect(STATUS_STYLE.customer.color).toBe("var(--sea)");
  expect(TYPE_STYLE.note.color).toBe("var(--swatch-midnight)");
  expect(TYPE_STYLE.call.color).toBe("var(--coral)");
  expect(TYPE_STYLE.email.color).toBe("var(--cerulean)");
  expect(TYPE_STYLE.stage_change.color).toBe("var(--sea)");
});
