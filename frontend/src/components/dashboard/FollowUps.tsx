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

interface RowProps {
  activity: Activity;
  onDone: (a: Activity) => void;
  late?: boolean;
  isToday?: boolean;
}

function FollowUpRow({ activity: a, onDone, late = false, isToday = false }: RowProps) {
  return (
    <li className={`${s.task} ${late ? s.late : ""}`} data-testid="follow-up">
      <DoneCheckbox
        checked={false}
        onChange={() => onDone(a)}
        label={`Mark done: ${a.description}`}
      />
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

interface TabsProps {
  tab: Tab | "";
  onChange: (tab: Tab | "") => void;
  counts: Record<Tab, number>;
}

function FollowUpTabs({ tab, onChange, counts }: TabsProps) {
  return (
    <ToggleGroup.Root
      type="single"
      value={tab}
      onValueChange={(v) => onChange(v as Tab | "")}
      className={s.tabs}
      aria-label="Show follow-ups"
    >
      <ToggleGroup.Item
        value="overdue"
        className={`${s.tab} ${counts.overdue ? s.tabOverdue : ""}`}
      >
        Overdue {counts.overdue}
      </ToggleGroup.Item>
      <ToggleGroup.Item value="today" className={s.tab}>
        Today {counts.today}
      </ToggleGroup.Item>
      <ToggleGroup.Item value="upcoming" className={s.tab}>
        Next 14 days {counts.upcoming}
      </ToggleGroup.Item>
    </ToggleGroup.Root>
  );
}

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

  const shows = (t: Tab) => tab === "" || tab === t;
  const allComingUp = [
    ...(shows("today")
      ? today.map((a) => <FollowUpRow key={a.id} activity={a} onDone={done} isToday />)
      : []),
    ...(shows("upcoming")
      ? upcoming.map((a) => <FollowUpRow key={a.id} activity={a} onDone={done} />)
      : []),
  ];
  // The default view keeps the panel short until the rest is asked for.
  const limit = tab === "" && !showAll ? 4 : Infinity;
  const comingUp = allComingUp.slice(0, limit);
  const more = allComingUp.length - comingUp.length;
  const overdueRows = shows("overdue")
    ? overdue.map((a) => <FollowUpRow key={a.id} activity={a} onDone={done} late />)
    : [];
  const nothing = overdueRows.length === 0 && comingUp.length === 0;

  return (
    <Panel title="Follow-ups" aria-label="Follow-ups">
      <FollowUpTabs
        tab={tab}
        onChange={setTab}
        counts={{ overdue: overdue.length, today: today.length, upcoming: upcoming.length }}
      />
      {nothing ? (
        <EmptyState
          small
          line={tab === "overdue" ? "Nothing is overdue." : "Nothing to follow up on."}
        />
      ) : (
        <>
          {overdueRows.length > 0 && (
            <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>{overdueRows}</ul>
          )}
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
