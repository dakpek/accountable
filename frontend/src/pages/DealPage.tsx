import { Building2, UserRound } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { ApiError, errorMessage, isRecordId } from "../api/client";
import { useDeal, useMoveDeal } from "../api/deals";
import { useActions } from "../components/Actions";
import { PageHeader } from "../components/layout/PageHeader";
import { LostReasonDialog } from "../components/pipeline/LostReasonDialog";
import { Timeline } from "../components/Timeline";
import { LateBadge, StageBadge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { LoadError, Loading } from "../components/ui/EmptyState";
import { Panel } from "../components/ui/Panel";
import { isLate, todayIso } from "../lib/dates";
import { formatDate, money, percent } from "../lib/format";
import { expectedRevenue } from "../lib/pipeline";
import { STAGE_STYLE, STAGES } from "../lib/stages";
import type { Deal, Stage } from "../lib/types";
import { MissingRecord } from "./NotFound";
import p from "./pages.module.css";

const END_OF_COLUMN = 1_000_000;

/** Change the stage in one click. Lost asks for a reason first. */
function StagePicker({ deal }: { deal: Deal }) {
  const move = useMoveDeal({
    onError: (e) => toast.error(`The stage wasn't changed. ${errorMessage(e)}`),
  });
  const [askReason, setAskReason] = useState(false);

  function changeStage(stage: Stage, lostReason: string | null = null) {
    move.move(
      { id: deal.id, stage, index: END_OF_COLUMN, lost_reason: lostReason },
      { onSuccess: () => toast.success(`Moved to ${STAGE_STYLE[stage].label}`) },
    );
  }

  return (
    <>
      <div className={p.stageSelect} role="radiogroup" aria-label="Stage">
        {STAGES.map((stage) => (
          <button
            key={stage}
            type="button"
            role="radio"
            aria-checked={deal.stage === stage}
            className={p.stageOption}
            style={
              deal.stage === stage
                ? { background: STAGE_STYLE[stage].pale, color: STAGE_STYLE[stage].ink }
                : undefined
            }
            disabled={move.isPending}
            onClick={() => {
              // Already at this stage: nothing to change. Edit changes a lost reason.
              if (stage === deal.stage) return;
              if (stage === "lost") setAskReason(true);
              else changeStage(stage);
            }}
          >
            <span
              className={p.stageDot}
              style={{ background: STAGE_STYLE[stage].color }}
              aria-hidden
            />
            {STAGE_STYLE[stage].label}
          </button>
        ))}
      </div>
      {askReason && (
        <LostReasonDialog
          dealName={deal.name}
          onDone={(reason) => {
            setAskReason(false);
            changeStage("lost", reason);
          }}
        />
      )}
    </>
  );
}

function DealFigures({ deal }: { deal: Deal }) {
  const late = isLate(deal, todayIso());
  return (
    <div className={p.figures}>
      <div className={p.figure}>
        <div className={p.figureLabel}>Value</div>
        <div className={p.figureValue}>{money(deal.value)}</div>
      </div>
      <div className={p.figure}>
        <div className={p.figureLabel}>Probability of close</div>
        <div className={p.figureValue}>{percent(deal.probability)}</div>
      </div>
      <div className={p.figure}>
        <div className={p.figureLabel}>Expected revenue</div>
        <div className={p.figureValue}>{money(expectedRevenue(deal))}</div>
      </div>
      <div className={p.figure}>
        <div className={p.figureLabel}>
          {deal.stage === "won" || deal.stage === "lost" ? "Close date" : "Expected close date"}
        </div>
        <div className={p.figureValue}>
          <span className={late ? p.lateDate : undefined}>{formatDate(deal.close_date)}</span>
          {late && <LateBadge />}
        </div>
      </div>
    </div>
  );
}

export function DealPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const actions = useActions();
  const { data: deal, error, isLoading } = useDeal(id);

  if (isLoading) return <Loading />;
  if (!isRecordId(id) || (error instanceof ApiError && error.status === 404))
    return <MissingRecord what="deal" to="/deals" label="Back to deals" />;
  if (error || !deal) return <LoadError error={error} />;

  return (
    <>
      <PageHeader
        back={{ to: "/deals", label: "Deals" }}
        title={
          <span className={p.recordTitle}>
            {deal.name} <StageBadge stage={deal.stage} />
          </span>
        }
        line={
          <div className={p.recordLine}>
            <Link to={`/organizations/${deal.organization_id}`}>
              <Building2 aria-hidden />
              {deal.organization_name}
            </Link>
            {deal.contact_id ? (
              <Link to={`/contacts/${deal.contact_id}`}>
                <UserRound aria-hidden />
                {deal.contact_name}
              </Link>
            ) : (
              <span>
                <UserRound aria-hidden />
                No main contact
              </span>
            )}
          </div>
        }
        actions={
          <>
            <Button variant="quiet" onClick={() => actions.editDeal(deal)}>
              Edit
            </Button>
            <Button
              variant="quiet"
              onClick={() => actions.deleteDeal(deal, () => navigate("/deals"))}
            >
              Delete
            </Button>
            <Button
              onClick={() => actions.logActivity({ deal_id: deal.id, contact_id: deal.contact_id })}
            >
              Log activity
            </Button>
          </>
        }
      />
      <StagePicker deal={deal} />
      <DealFigures deal={deal} />
      {deal.stage === "lost" && (
        <Panel title="Lost reason">
          <p className={p.notes}>{deal.lost_reason || "No reason given."}</p>
        </Panel>
      )}
      <div style={{ marginTop: deal.stage === "lost" ? 20 : 0 }}>
        <Panel
          title="Timeline"
          actions={
            <Button
              size="small"
              variant="quiet"
              onClick={() => actions.logActivity({ deal_id: deal.id, contact_id: deal.contact_id })}
            >
              Log activity
            </Button>
          }
        >
          <Timeline activities={deal.timeline} context="deal" />
        </Panel>
      </div>
    </>
  );
}
