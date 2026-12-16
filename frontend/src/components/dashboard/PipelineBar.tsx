import { Tooltip } from "radix-ui";
import { useNavigate } from "react-router";
import { money, moneyShort } from "../../lib/format";
import { STAGE_STYLE } from "../../lib/stages";
import type { Dashboard } from "../../lib/types";
import s from "./dashboard.module.css";

/** The open pipeline split by stage (R41). Clicking it opens the Pipeline. */
export function PipelineBar({ stages }: { stages: Dashboard["pipeline"] }) {
  const navigate = useNavigate();
  const total = stages.reduce((sum, st) => sum + st.value, 0);
  const shown = stages.filter((st) => st.value > 0);

  return (
    <Tooltip.Provider delayDuration={100}>
      <button
        type="button"
        className={s.pipe}
        onClick={() => navigate("/pipeline")}
        aria-label="Pipeline by stage. Open the pipeline"
      >
        <div className={s.pipeHead}>
          <span>
            <b>Pipeline by stage</b>
          </span>
          <span>Open the pipeline</span>
        </div>
        {total === 0 ? (
          <div className={s.pipeBar} style={{ background: "var(--line)", borderRadius: 5 }} />
        ) : (
          <>
            <div className={s.pipeBar} data-testid="pipeline-bar">
              {shown.map((st) => (
                <Tooltip.Root key={st.stage}>
                  <Tooltip.Trigger asChild>
                    <span
                      className={s.pipeSeg}
                      style={{ flex: st.value, background: STAGE_STYLE[st.stage].color }}
                      data-stage={st.stage}
                    />
                  </Tooltip.Trigger>
                  <Tooltip.Portal>
                    <Tooltip.Content className={s.tooltip} sideOffset={6}>
                      <b>
                        {STAGE_STYLE[st.stage].label}, {st.count}{" "}
                        {st.count === 1 ? "deal" : "deals"}
                      </b>
                      <span>{money(st.value)}</span>
                      <br />
                      <span>Expected {money(st.expected_revenue)}</span>
                    </Tooltip.Content>
                  </Tooltip.Portal>
                </Tooltip.Root>
              ))}
            </div>
            <div className={s.pipeLabels}>
              {shown.map((st) => (
                <span key={st.stage} className={s.pipeLabel} style={{ flex: st.value }}>
                  <b style={{ color: STAGE_STYLE[st.stage].ink }}>{STAGE_STYLE[st.stage].label}</b>
                  <span>{moneyShort(st.value)}</span>
                </span>
              ))}
            </div>
          </>
        )}
      </button>
    </Tooltip.Provider>
  );
}
