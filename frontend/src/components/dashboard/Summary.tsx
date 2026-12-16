import { Fragment, type ReactNode } from "react";
import { moneyBare, percent, signedPercent } from "../../lib/format";
import type { Dashboard } from "../../lib/types";
import s from "./dashboard.module.css";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function N({ children }: { children: ReactNode }) {
  return <span className={s.n}>{children}</span>;
}

function Usd({ value }: { value: number }) {
  return (
    <>
      <N>{moneyBare(value)}</N>
      <span className={s.cur}>USD</span>
    </>
  );
}

/** The opening sentences (R37), built from the figures, with one and none handled. */
export function Summary({ data }: { data: Dashboard }) {
  const { summary, facts, months } = data;
  const lastMonth =
    MONTHS[Number(months[months.length - 2]?.month.slice(5, 7)) - 1] ?? facts.last_month_label;

  const won =
    summary.won_count === 0 ? (
      <>This month you've won no deals yet.</>
    ) : (
      <>
        This month you've won <N>{summary.won_count}</N>{" "}
        {summary.won_count === 1 ? "deal" : "deals"} worth <Usd value={summary.won_value} />.
      </>
    );

  const open =
    summary.open_count === 0 ? (
      <>There are no open deals.</>
    ) : (
      <>
        {summary.open_count === 1 ? "There is " : "There are "}
        <N>{summary.open_count}</N> open {summary.open_count === 1 ? "deal" : "deals"} worth{" "}
        <Usd value={summary.open_value} />, with <Usd value={summary.expected_revenue} /> expected.
      </>
    );

  const overdue =
    summary.overdue_follow_ups > 0 ? (
      <span className={s.warn} data-testid="overdue-sentence">
        <N>{summary.overdue_follow_ups}</N>{" "}
        {summary.overdue_follow_ups === 1 ? "follow-up is" : "follow-ups are"} overdue.
      </span>
    ) : null;

  const parts = [won, open, overdue].filter(Boolean);

  return (
    <section className={s.summary} aria-label="Summary">
      <p className={s.sentence} data-testid="summary-sentence">
        {parts.map((part, i) => (
          <Fragment key={i}>
            {i > 0 && " "}
            {part}
          </Fragment>
        ))}
      </p>
      <div className={s.facts}>
        <span data-testid="fact-win-rate">
          {facts.win_rate === null ? (
            "No deals closed in the last 12 months"
          ) : (
            <>
              <b>{percent(facts.win_rate)}</b>win rate over 12 months
            </>
          )}
        </span>
        <span data-testid="fact-change">
          {facts.change_on_last_month === null ? (
            `Nothing won in ${lastMonth} to compare with`
          ) : (
            <>
              <b>{signedPercent(facts.change_on_last_month)}</b>won on {lastMonth}
            </>
          )}
        </span>
        <span data-testid="fact-late">
          {facts.late_deals === 0 ? (
            "No deals running late"
          ) : (
            <>
              <b>{facts.late_deals}</b>
              {facts.late_deals === 1 ? "deal running late" : "deals running late"}
            </>
          )}
        </span>
      </div>
    </section>
  );
}
