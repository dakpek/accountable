import { moneyShort, percent } from "../../lib/format";
import { STAGE_STYLE } from "../../lib/stages";
import type { Dashboard } from "../../lib/types";
import { EmptyState } from "../ui/EmptyState";
import { Panel } from "../ui/Panel";
import s from "./dashboard.module.css";

/** Value that reached each stage, with the share of the first stage and what carried on (R40). */
export function Funnel({ steps }: { steps: Dashboard["funnel"] }) {
  const first = steps[0]?.value ?? 0;
  return (
    <Panel
      title="Sales funnel"
      sub="Value of deals that reached each stage"
      aria-label="Sales funnel"
    >
      {first === 0 ? (
        <EmptyState small line="No deals here yet." />
      ) : (
        <div data-testid="funnel">
          {steps.map((step, i) => {
            const style = STAGE_STYLE[step.stage];
            const share = (step.value / first) * 100;
            const previous = steps[i - 1];
            return (
              <div key={step.stage}>
                {previous && (
                  <div className={s.fstep} style={{ marginTop: 0 }}>
                    <span />
                    <div className={s.carried}>
                      {previous.value ? percent((step.value / previous.value) * 100) : "0%"} carried
                      on
                    </div>
                  </div>
                )}
                <div className={s.fstep}>
                  <span className={s.fname}>{style.label}</span>
                  <div
                    className={s.fbar}
                    data-testid={`funnel-${step.stage}`}
                    style={{
                      width: `${Math.max(share, 48)}%`,
                      background: style.color,
                      color: style.onColor,
                    }}
                    title={`${step.count} ${step.count === 1 ? "deal" : "deals"}`}
                  >
                    <span>{moneyShort(step.value)}</span>
                    <span>{percent(share)}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Panel>
  );
}
