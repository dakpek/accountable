import { ToggleGroup } from "radix-ui";
import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { useMarkDone } from "../../api/activities";
import { errorMessage } from "../../api/client";
import { formatShortDate } from "../../lib/format";
import type { Activity, Dashboard } from "../../lib/types";
import { DoneCheckbox } from "../ui/CheckCircle";
import { EmptyState } from "../ui/EmptyState";
import { Panel } from "../ui/Panel";
import s from "./dashboard.module.css";

type Tab = "overdue" | "today" | "upcoming";

/** Follow-ups not yet done (R42): overdue first, then coming up. A tab narrows the list. */
export function FollowUps({ followUps }: { followUps: Dashboard["follow_ups"] }) {
  const [tab, setTab] = useState<Tab | "">("");
  const [showAll, setShowAll] = useState(false);
  const [doneIds, setDoneIds] = useState<Set<number>>(new Set());
  const markDone = useMarkDone();

  const left = (list: Activity[]) => list.filter((a) => !doneIds.has(a.id));
  const overdue = left(followUps.overdue);
  const today = left(followUps.today);
  const upcoming = left(followUps.upcoming);

  async function done(a: Activity) {
    // Leaves the list at once; comes back if the server refuses.
    setDoneIds((ids) => new Set(ids).add(a.id));
    // Awaited, because callbacks passed to mutate() only run for the latest of several quick calls.
    try {
      await markDone.mutateAsync({ id: a.id, done: true });
      toast.success("Follow-up done");
    } catch (e) {
      setDoneIds((ids) => {
        const next = new Set(ids);
        next.delete(a.id);
        return next;
      });
      toast.error(errorMessage(e));
    }
  }

  function row(a: Activity, late = false, isToday = false) {
    return (
      <li key={a.id} className={`${s.task} ${late ? s.late : ""}`} data-testid="follow-up">
        <DoneCheckbox checked={false} onChange={() => done(a)} label={`Mark done: ${a.description}`} />
        <div>
          <div className={s.taskText}>{a.description}</div>
          <div className={s.taskLink}>
            {a.contact_id && <Link to={`/contacts/${a.contact_id}`}>{a.contact_name}</Link>}
            {a.contact_id && a.deal_id && <span style={{ color: "var(--ink-soft)" }}> · </span>}
            {a.deal_id && <Link to={`/deals/${a.deal_id}`}>{a.deal_name}</Link>}
          </div>
        </div>
        <span className={s.taskDate}>{isToday ? "Today" : formatShortDate(a.follow_up_date!)}</span>
      </li>
    );
  }

  const allComingUp = [...(tab === "" || tab === "today" ? today.map((a) => row(a, false, true)) : []), ...(tab === "" || tab === "upcoming" ? upcoming.map((a) => row(a)) : [])];
  // The default view keeps the panel short until the rest is asked for.
  const limit = tab === "" && !showAll ? 4 : Infinity;
  const comingUp = allComingUp.slice(0, limit);
  const more = allComingUp.length - comingUp.length;
  const overdueRows = tab === "" || tab === "overdue" ? overdue.map((a) => row(a, true)) : [];
  const nothing = overdueRows.length === 0 && comingUp.length === 0;

  return (
    <Panel title="Follow-ups" aria-label="Follow-ups">
      <ToggleGroup.Root type="single" value={tab} onValueChange={(v) => setTab(v as Tab | "")} className={s.tabs} aria-label="Show follow-ups">
        <ToggleGroup.Item value="overdue" className={`${s.tab} ${overdue.length ? s.tabOverdue : ""}`}>
          Overdue {overdue.length}
        </ToggleGroup.Item>
        <ToggleGroup.Item value="today" className={s.tab}>
          Today {today.length}
        </ToggleGroup.Item>
        <ToggleGroup.Item value="upcoming" className={s.tab}>
          Next 14 days {upcoming.length}
        </ToggleGroup.Item>
      </ToggleGroup.Root>
      {nothing ? (
        <EmptyState small line={tab === "overdue" ? "Nothing is overdue." : "Nothing to follow up on."} />
      ) : (
        <>
          {overdueRows.length > 0 && <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>{overdueRows}</ul>}
          {comingUp.length > 0 && (
            <>
              {overdueRows.length > 0 && <div className={s.group}>Coming up</div>}
              <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>{comingUp}</ul>
              {more > 0 && (
                <button type="button" className={s.more} onClick={() => setShowAll(true)}>
                  {more} more in the next 14 days
                </button>
              )}
            </>
          )}
        </>
      )}
    </Panel>
  );
}
