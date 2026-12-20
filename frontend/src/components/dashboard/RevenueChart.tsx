import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  LabelList,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { axisMoney, money, moneyShort } from "../../lib/format";
import type { Dashboard } from "../../lib/types";
import { Panel } from "../ui/Panel";
import s from "./dashboard.module.css";

type Month = Dashboard["months"][number];

// Tokens from styles/tokens.css, so the chart follows the light or dark mode.
const SEA = "var(--sea)";
const SEA_INK = "var(--sea-ink)";
const RASPBERRY = "var(--raspberry)";
const SOFT = "var(--ink-soft)";
const INK = "var(--ink)";
const GRID = "var(--chart-grid)";
const BAND = "var(--chart-band)";
const CURSOR = "var(--chart-cursor)";
const DOT = "var(--panel)";
const axisTick = { fontFamily: "JetBrains Mono", fontSize: 11, fill: SOFT };
const Y_WIDTH = 56;
// Charts don't animate under automated tests, so screenshots and checks are stable.
const animate = typeof navigator === "undefined" || !navigator.webdriver;

function Tip({ active, payload }: { active?: boolean; payload?: { payload: Month }[] }) {
  if (!active || !payload?.length) return null;
  const m = payload[0].payload;
  return (
    <div className={s.chartTip}>
      <b>
        {m.label} {m.month.slice(0, 4)}
      </b>
      <div>
        <span>Revenue won</span>
        <span>{money(m.revenue)}</span>
      </div>
      <div>
        <span>Deals won</span>
        <span>{m.won}</span>
      </div>
      <div>
        <span>Deals lost</span>
        <span>{m.lost}</span>
      </div>
    </div>
  );
}

/** A round axis top: 3 equal steps that cover the biggest month. */
export function niceMax(max: number): number {
  if (max <= 0) return 30_000;
  const rawStep = max / 3;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const step = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]
    .map((f) => f * magnitude)
    .find((v) => v >= rawStep)!;
  return step * 3;
}

/**
 * Revenue won as a line with a light fill, over grouped won and lost bars on the
 * same months (R38). One chart with two value axes: the line uses the top part,
 * the bars the bottom, and the current month's band runs through both.
 */
export function RevenueChart({ months }: { months: Month[] }) {
  const current = months.find((m) => m.current);
  const top = niceMax(Math.max(...months.map((m) => m.revenue)));
  // At least 4, so a month with one deal has a small bar.
  const maxCount = Math.max(4, ...months.map((m) => Math.max(m.won, m.lost)));

  return (
    <Panel
      aria-label="Last 12 months"
      title="Last 12 months"
      sub="Revenue won each month, and the number of deals won and lost"
      actions={
        <div className={s.legend} aria-hidden>
          <span>
            <i style={{ background: SEA_INK }} />
            Revenue won
          </span>
          <span>
            <i className={s.sq} style={{ background: SEA }} />
            Deals won
          </span>
          <span>
            <i className={s.sq} style={{ background: RASPBERRY }} />
            Deals lost
          </span>
        </div>
      }
    >
      <div
        data-testid="revenue-chart"
        role="img"
        aria-label="Revenue won each month as a line, and deals won and lost each month as bars, over the last 12 months"
      >
        <ResponsiveContainer width="100%" height={330}>
          <ComposedChart
            data={months}
            margin={{ top: 28, right: 44, bottom: 0, left: 8 }}
            barGap={2}
            barCategoryGap="30%"
          >
            <defs>
              <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                {/* Through style, as var() in a stop-color attribute isn't reliable. */}
                <stop offset="0" style={{ stopColor: SEA, stopOpacity: 0.22 }} />
                <stop offset="1" style={{ stopColor: SEA, stopOpacity: 0 }} />
              </linearGradient>
            </defs>
            {current && (
              <ReferenceArea
                yAxisId="revenue"
                x1={current.label}
                x2={current.label}
                ifOverflow="visible"
                // Taller than the plot, so it holds the revenue label above and the month below.
                shape={({
                  x = 0,
                  y = 0,
                  width = 0,
                  height = 0,
                }: {
                  x?: number;
                  y?: number;
                  width?: number;
                  height?: number;
                }) => (
                  <rect x={x} y={y - 26} width={width} height={height + 54} rx={10} fill={BAND} />
                )}
              />
            )}
            <CartesianGrid yAxisId="revenue" vertical={false} stroke={GRID} syncWithTicks />
            <text x={Y_WIDTH} y={272} textAnchor="end" style={axisTick}>
              deals
            </text>
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              interval={0}
              tick={(props: {
                x?: number | string;
                y?: number | string;
                payload?: { value: string; index: number };
              }) => {
                const isCurrent = months[props.payload?.index ?? -1]?.current;
                return (
                  <text
                    x={Number(props.x)}
                    y={Number(props.y) + 12}
                    textAnchor="middle"
                    style={{
                      ...axisTick,
                      fill: isCurrent ? INK : SOFT,
                      fontWeight: isCurrent ? 600 : 400,
                    }}
                  >
                    {props.payload?.value}
                  </text>
                );
              }}
            />
            <YAxis
              yAxisId="revenue"
              width={Y_WIDTH}
              domain={[-top * 0.62, top]}
              type="number"
              interval={0}
              allowDataOverflow
              ticks={[0, top / 3, (2 * top) / 3, top]}
              tickFormatter={axisMoney}
              tick={axisTick}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              yAxisId="deals"
              orientation="right"
              hide
              domain={[0, maxCount * 3.3]}
              allowDecimals={false}
            />
            <Tooltip content={<Tip />} cursor={{ fill: CURSOR }} />
            <Bar
              yAxisId="deals"
              dataKey="won"
              name="Deals won"
              fill={SEA}
              radius={[3, 3, 0, 0]}
              maxBarSize={12}
              isAnimationActive={animate}
            />
            <Bar
              yAxisId="deals"
              dataKey="lost"
              name="Deals lost"
              fill={RASPBERRY}
              radius={[3, 3, 0, 0]}
              maxBarSize={12}
              isAnimationActive={animate}
            />
            <Area
              yAxisId="revenue"
              type="monotone"
              dataKey="revenue"
              name="Revenue won"
              baseValue={0}
              stroke={SEA_INK}
              strokeWidth={2.5}
              fill="url(#revenueFill)"
              isAnimationActive={animate}
              dot={(props: { cx?: number; cy?: number; index?: number }) => {
                const isCurrent = months[props.index ?? 0]?.current;
                return (
                  <circle
                    key={props.index}
                    cx={props.cx}
                    cy={props.cy}
                    r={isCurrent ? 5 : 3}
                    fill={isCurrent ? SEA : DOT}
                    stroke={SEA_INK}
                    strokeWidth={2}
                  />
                );
              }}
              activeDot={{ r: 5, fill: SEA, stroke: SEA_INK, strokeWidth: 2 }}
            >
              <LabelList
                dataKey="revenue"
                content={(props: { x?: number | string; y?: number | string; index?: number }) => {
                  const m = months[props.index ?? -1];
                  if (!m?.current) return null;
                  return (
                    <text
                      x={Number(props.x)}
                      y={Number(props.y) - 14}
                      textAnchor="middle"
                      data-testid="current-month-label"
                      style={{
                        fontFamily: "JetBrains Mono",
                        fontSize: 12,
                        fontWeight: 600,
                        fill: INK,
                      }}
                    >
                      {moneyShort(m.revenue)}
                    </text>
                  );
                }}
              />
            </Area>
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
}
