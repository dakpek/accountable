import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ActionsProvider } from "../components/Actions";
import { stubChartSize } from "../test/chartSize";
import { todayIso } from "../lib/dates";
import { formatLongDate } from "../lib/format";
import type { Dashboard as Figures } from "../lib/types";
import { renderWith } from "../test/render";
import { Dashboard } from "./Dashboard";

const figures: Figures = {
  today: "2026-12-15",
  summary: {
    won_count: 3,
    won_value: 96_400,
    open_count: 18,
    open_value: 1_284_500,
    expected_revenue: 420_500,
    overdue_follow_ups: 0,
  },
  facts: {
    win_rate: 75,
    won_12_months: 30,
    lost_12_months: 10,
    change_on_last_month: 18,
    last_month_label: "Nov",
    late_deals: 2,
  },
  months: [
    { month: "2026-11", label: "Nov", revenue: 0, won: 0, lost: 0, current: false },
    { month: "2026-12", label: "Dec", revenue: 96_400, won: 3, lost: 0, current: true },
  ],
  funnel: [{ stage: "new", value: 200_000, count: 8 }],
  pipeline: [{ stage: "new", count: 1, value: 50_000, expected_revenue: 5_000 }],
  follow_ups: { overdue: [], today: [], upcoming: [] },
  recent: [],
};

function open(response: Promise<Response>) {
  const fetchMock = vi.fn<typeof fetch>(() => response);
  vi.stubGlobal("fetch", fetchMock);
  renderWith(
    <ActionsProvider>
      <Dashboard />
    </ActionsProvider>,
  );
  return fetchMock;
}

beforeEach(() => stubChartSize());
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("asks for today's figures and shows every section", async () => {
  const fetchMock = open(Promise.resolve(Response.json(figures)));
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(formatLongDate(new Date()));
  expect(screen.getByText("Loading...")).toBeInTheDocument();

  expect(await screen.findByTestId("summary-sentence")).toHaveTextContent("3 deals worth $96,400");
  for (const name of [
    "Summary",
    "Last 12 months",
    "Sales funnel",
    "Follow-ups",
    "Recent activity",
  ]) {
    expect(screen.getByRole("region", { name })).toBeInTheDocument();
  }
  expect(screen.getByTestId("pipeline-bar")).toBeInTheDocument();
  expect(fetchMock.mock.calls[0][0]).toBe(`/api/dashboard?today=${todayIso()}`);
});

it("shows why the figures couldn't load", async () => {
  open(Promise.resolve(Response.json({ detail: "The database is locked." }, { status: 500 })));
  expect(await screen.findByRole("alert")).toHaveTextContent("The database is locked.");
});

it.each(["New deal", "Log activity"])("opens a form from %s", async (name) => {
  open(new Promise(() => {}));
  await userEvent.setup().click(screen.getByRole("button", { name }));
  expect(screen.getByRole("dialog")).toBeInTheDocument();
});
