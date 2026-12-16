import { render, screen } from "@testing-library/react";
import type { Dashboard } from "../../lib/types";
import { Summary } from "./Summary";

function data(
  summary: Partial<Dashboard["summary"]> = {},
  facts: Partial<Dashboard["facts"]> = {},
): Dashboard {
  return {
    today: "2026-12-15",
    summary: {
      won_count: 3,
      won_value: 96400,
      open_count: 18,
      open_value: 1284500,
      expected_revenue: 420500,
      overdue_follow_ups: 2,
      ...summary,
    },
    facts: {
      win_rate: 75,
      won_12_months: 30,
      lost_12_months: 10,
      change_on_last_month: 18,
      last_month_label: "Nov",
      late_deals: 2,
      ...facts,
    },
    months: [
      { month: "2026-11", label: "Nov", revenue: 0, won: 0, lost: 0, current: false },
      { month: "2026-12", label: "Dec", revenue: 0, won: 0, lost: 0, current: true },
    ],
    funnel: [],
    pipeline: [],
    follow_ups: { overdue: [], today: [], upcoming: [] },
    recent: [],
  };
}

function sentence() {
  return screen.getByTestId("summary-sentence").textContent?.replace(/\s+/g, " ").trim();
}

it("reads well for many", () => {
  render(<Summary data={data()} />);
  expect(sentence()).toBe(
    "This month you've won 3 deals worth $96,400USD. There are 18 open deals worth $1,284,500USD, with $420,500USD expected. 2 follow-ups are overdue.",
  );
  expect(screen.getByTestId("fact-win-rate")).toHaveTextContent("75%win rate over 12 months");
  expect(screen.getByTestId("fact-change")).toHaveTextContent("+18%won on November");
  expect(screen.getByTestId("fact-late")).toHaveTextContent("2deals running late");
});

it("reads well for one", () => {
  render(
    <Summary
      data={data(
        {
          won_count: 1,
          won_value: 5000,
          open_count: 1,
          open_value: 7000,
          expected_revenue: 700,
          overdue_follow_ups: 1,
        },
        { late_deals: 1 },
      )}
    />,
  );
  expect(sentence()).toBe(
    "This month you've won 1 deal worth $5,000USD. There is 1 open deal worth $7,000USD, with $700USD expected. 1 follow-up is overdue.",
  );
  expect(screen.getByTestId("fact-late")).toHaveTextContent("1deal running late");
});

it("reads well for none, and leaves out the overdue part", () => {
  render(
    <Summary
      data={data(
        {
          won_count: 0,
          won_value: 0,
          open_count: 0,
          open_value: 0,
          expected_revenue: 0,
          overdue_follow_ups: 0,
        },
        { win_rate: null, change_on_last_month: null, late_deals: 0 },
      )}
    />,
  );
  expect(sentence()).toBe("This month you've won no deals yet. There are no open deals.");
  expect(screen.queryByTestId("overdue-sentence")).not.toBeInTheDocument();
  expect(screen.getByTestId("fact-win-rate")).toHaveTextContent(
    "No deals closed in the last 12 months",
  );
  expect(screen.getByTestId("fact-change")).toHaveTextContent(
    "Nothing won in November to compare with",
  );
  expect(screen.getByTestId("fact-late")).toHaveTextContent("No deals running late");
});

it("shows the overdue part in Raspberry", () => {
  render(<Summary data={data()} />);
  expect(screen.getByTestId("overdue-sentence").className).toMatch(/warn/);
});

it("shows a fall on last month with a minus sign", () => {
  render(<Summary data={data({}, { change_on_last_month: -12 })} />);
  expect(screen.getByTestId("fact-change")).toHaveTextContent("-12%won on November");
});
