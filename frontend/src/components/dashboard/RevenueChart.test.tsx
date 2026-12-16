import { fireEvent, render, screen, within } from "@testing-library/react";
import type { Dashboard } from "../../lib/types";
import { RevenueChart, niceMax } from "./RevenueChart";
import { stubChartSize } from "../../test/chartSize";

// As under Playwright: the chart doesn't animate, so its labels are there at once.
// Hoisted, because the chart checks this when it's imported.
vi.hoisted(() => Object.defineProperty(navigator, "webdriver", { value: true }));

const months: Dashboard["months"] = [
  { month: "2026-10", label: "Oct", revenue: 40_000, won: 2, lost: 1, current: false },
  { month: "2026-11", label: "Nov", revenue: 81_500, won: 3, lost: 0, current: false },
  { month: "2026-12", label: "Dec", revenue: 96_400, won: 5, lost: 2, current: true },
];

beforeEach(() => stubChartSize());
afterEach(() => vi.restoreAllMocks());

it("has a round axis top that covers the biggest month", () => {
  expect(niceMax(0)).toBe(30_000);
  expect(niceMax(96_400)).toBe(120_000);
  expect(niceMax(300_000)).toBe(300_000);
  expect(niceMax(310_000)).toBe(450_000);
});

it("labels every month and the revenue axis, and writes out only this month's revenue", () => {
  render(<RevenueChart months={months} />);
  // Recharts also leaves the text it last measured in the page, outside the chart.
  const chart = within(screen.getByTestId("revenue-chart"));
  for (const label of ["Oct", "Nov", "Dec", "$0", "$40K", "$80K", "$120K"]) {
    expect(chart.getByText(label)).toBeInTheDocument();
  }
  expect(chart.getByText("Dec")).toHaveStyle({ fontWeight: 600 });
  expect(chart.getByText("Nov")).toHaveStyle({ fontWeight: 400 });
  expect(screen.getAllByTestId("current-month-label").map((el) => el.textContent)).toEqual([
    "$96.4K USD",
  ]);
});

it("gives the month's figures on hover", async () => {
  const { container } = render(<RevenueChart months={months} />);
  const chart = container.querySelector(".recharts-wrapper")!;
  fireEvent.mouseMove(chart, { clientX: 460, clientY: 100 });
  const heading = await screen.findByText("Nov 2026");
  expect(heading.parentElement).toHaveTextContent(
    "Nov 2026Revenue won$81,500 USDDeals won3Deals lost0",
  );
});
