import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useLocation } from "react-router";
import { Toaster } from "sonner";
import { Pipeline } from "../../pages/Pipeline";
import { renderWith } from "../../test/render";
import type { Deal } from "../../lib/types";
import { ActionsProvider } from "../Actions";
import { deal, layOutBoard, press } from "../../test/board";

const deals: Deal[] = [
  deal(1, "Audit", "new", 0),
  deal(2, "Backup", "new", 1),
  deal(3, "Cameras", "qualified", 0),
  deal(4, "Desks", "negotiation", 0),
  deal(5, "Elevators", "won", 0),
  { ...deal(6, "Fences", "lost", 0), lost_reason: "Too dear" },
];

function Where() {
  return <output aria-label="Address">{useLocation().pathname}</output>;
}

/** Moves answer with `moveStatus`; the refetch of the deals never ends, so the screen shows the move itself. */
function setup({ moveStatus = 200, list = deals }: { moveStatus?: number; list?: Deal[] } = {}) {
  const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
    if (init?.method !== "POST") return new Promise<Response>(() => {});
    const body = moveStatus === 200 ? "{}" : '{"detail":"Try again."}';
    return Promise.resolve(new Response(body, { status: moveStatus }));
  });
  vi.stubGlobal("fetch", fetchMock);
  renderWith(
    <ActionsProvider>
      <Routes>
        <Route path="/" element={<Pipeline />} />
        <Route path="*" element={null} />
      </Routes>
      <Where />
      <Toaster />
    </ActionsProvider>,
    { deals: list },
  );
  const moves = () =>
    fetchMock.mock.calls
      .filter(([url]) => url.endsWith("/move"))
      .map(([url, init]) => ({ url, ...JSON.parse(String(init?.body)) }));
  return { user: userEvent.setup(), moves };
}

const card = (name: string) => screen.getByRole("button", { name: new RegExp(`^${name}, `) });
const column = (name: string) => screen.getByRole("region", { name: `${name} column` });
const cardsIn = (name: string) =>
  within(column(name))
    .queryAllByTestId("deal-card")
    .map((c) => c.getAttribute("aria-label")?.split(",")[0]);

/** Pick a card up with Space, press the arrows, then finish with the last key. */
async function keys(name: string, ...codes: string[]) {
  const target = card(name);
  target.focus();
  await press(target, "Space");
  for (const code of codes) await press(document.body, code);
}

beforeEach(() => {
  layOutBoard();
  // jsdom has no animations; this one ends at once, as with reduced motion.
  Element.prototype.animate = function animate() {
    const animation = { onfinish: null as (() => void) | null, cancel: () => {} };
    queueMicrotask(() => animation.onfinish?.());
    return animation as unknown as Animation;
  };
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(Element.prototype, "animate");
});

it("moves a card to the next column and updates the totals at once", async () => {
  const { moves } = setup();
  expect(within(column("Qualified")).getByTestId("column-count")).toHaveTextContent("1");
  await keys("Audit", "ArrowRight", "Space");
  expect(cardsIn("New")).toEqual(["Backup"]);
  expect(cardsIn("Qualified")).toContain("Audit");
  expect(within(column("Qualified")).getByTestId("column-count")).toHaveTextContent("2");
  expect(within(column("Qualified")).getByTestId("column-value")).toHaveTextContent("$4,000");
  expect(moves()).toEqual([
    expect.objectContaining({ url: "/api/deals/1/move", stage: "qualified" }),
  ]);
});

it("moves a card within its column", async () => {
  const { moves } = setup();
  await keys("Audit", "ArrowDown", "Space");
  expect(cardsIn("New")).toEqual(["Backup", "Audit"]);
  expect(moves()).toEqual([
    { url: "/api/deals/1/move", stage: "new", index: 1, lost_reason: null },
  ]);
});

it("moves a card into an empty column", async () => {
  const { moves } = setup();
  expect(within(column("Proposal")).getByText("No deals here yet.")).toBeInTheDocument();
  await keys("Desks", "ArrowLeft", "Space");
  expect(cardsIn("Proposal")).toEqual(["Desks"]);
  expect(moves()).toEqual([
    { url: "/api/deals/4/move", stage: "proposal", index: 0, lost_reason: null },
  ]);
});

it("shows where the card will land, and puts it back on Escape", async () => {
  const { moves } = setup();
  await keys("Audit", "ArrowRight");
  expect(within(column("Qualified")).getByTestId("drop-line")).toBeInTheDocument();
  expect(screen.getByText("Audit is over Qualified.")).toBeInTheDocument();
  await press(document.body, "Escape");
  expect(screen.queryByTestId("drop-line")).not.toBeInTheDocument();
  expect(cardsIn("New")).toEqual(["Audit", "Backup"]);
  expect(screen.getByText("Move cancelled.")).toBeInTheDocument();
  expect(moves()).toEqual([]);
});

it("saves nothing when a card is dropped where it was", async () => {
  const { moves } = setup();
  await keys("Audit", "Space");
  expect(cardsIn("New")).toEqual(["Audit", "Backup"]);
  expect(moves()).toEqual([]);
});

it("drags with the mouse", async () => {
  const { moves } = setup();
  const point = (clientX: number, clientY: number) => ({
    clientX,
    clientY,
    button: 0,
    isPrimary: true,
  });
  const wait = () => new Promise((resolve) => setTimeout(resolve, 60));
  fireEvent.pointerDown(card("Audit"), point(50, 120));
  fireEvent.pointerMove(document, point(60, 120));
  await wait();
  // Over Negotiation, then outside every column, which keeps the last place.
  fireEvent.pointerMove(document, point(750, 130));
  await wait();
  expect(within(column("Negotiation")).getByTestId("drop-line")).toBeInTheDocument();
  fireEvent.pointerMove(document, point(750, 3000));
  await wait();
  fireEvent.pointerUp(document, point(750, 3000));
  await waitFor(() => expect(cardsIn("Negotiation")).toContain("Audit"));
  expect(moves()).toEqual([expect.objectContaining({ stage: "negotiation" })]);
});

describe("a move to Lost", () => {
  it("asks for a reason, with focus in the field, and saves it in the same place", async () => {
    const { user, moves } = setup();
    await keys("Elevators", "ArrowRight", "Space");
    const dialog = await screen.findByRole("dialog", { name: "Why was it lost?" });
    expect(within(dialog).getByLabelText("Lost reason")).toHaveFocus();
    await user.keyboard("  Chose a rival ");
    await user.click(within(dialog).getByRole("button", { name: "Save reason" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(within(column("Lost")).getByText("Chose a rival")).toBeInTheDocument();
    const [first, second] = moves();
    expect(first).toMatchObject({ stage: "lost", lost_reason: null });
    expect(second).toEqual({ ...first, lost_reason: "Chose a rival" });
  });

  it("keeps the move when the reason is skipped", async () => {
    const { user, moves } = setup();
    await keys("Elevators", "ArrowRight", "Space");
    await user.click(await screen.findByRole("button", { name: "Skip" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(cardsIn("Lost")).toContain("Elevators");
    expect(moves()).toHaveLength(1);
  });

  it("goes back and stops asking when the server refuses", async () => {
    setup({ moveStatus: 500 });
    await keys("Elevators", "ArrowRight", "Space");
    expect(await screen.findByText("The move wasn't saved. Try again.")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(cardsIn("Won")).toEqual(["Elevators"]);
    expect(cardsIn("Lost")).toEqual(["Fences"]);
  });
});

it("opens the deal on Enter, without picking it up", () => {
  setup();
  fireEvent.keyDown(card("Audit"), { key: "Enter", code: "Enter" });
  expect(screen.getByLabelText("Address")).toHaveTextContent("/deals/1");
});

it("opens the deal on a click", async () => {
  const { user } = setup();
  await user.click(card("Cameras"));
  expect(screen.getByLabelText("Address")).toHaveTextContent("/deals/3");
});

it("adds a deal from an open column, with its stage chosen", async () => {
  const { user } = setup();
  expect(within(column("Won")).queryByRole("button", { name: "+ Add deal" })).toBeNull();
  await user.click(within(column("Proposal")).getByRole("button", { name: "+ Add deal" }));
  expect(within(screen.getByRole("dialog")).getByLabelText(/^Stage/)).toHaveValue("proposal");
});

it("shows Late, the contact's initials and the lost reason on cards", () => {
  setup({
    list: [
      { ...deal(1, "Audit", "new", 0), close_date: "2020-01-31", contact_name: "Dana Whitfield" },
      { ...deal(2, "Backup", "new", 1), contact_name: "Priya Raman" },
      deals[5],
    ],
  });
  expect(within(card("Audit")).getByText("Late")).toBeInTheDocument();
  expect(within(card("Audit")).queryByText("DW")).not.toBeInTheDocument();
  expect(within(card("Backup")).getByText("PR")).toHaveAttribute("title", "Priya Raman");
  expect(within(card("Fences")).getByText("Too dear")).toBeInTheDocument();
});
