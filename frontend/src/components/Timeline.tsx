import { differenceInCalendarDays, format } from "date-fns";
import { ArrowRightLeft, Mail, Pencil, Phone, StickyNote, Trash2 } from "lucide-react";
import { Link } from "react-router";
import { toast } from "sonner";
import { useMarkDone } from "../api/activities";
import { errorMessage } from "../api/client";
import { isOverdue, parseLocalDateTime, todayIso } from "../lib/dates";
import { formatDate } from "../lib/format";
import { TYPE_STYLE } from "../lib/stages";
import type { Activity, AnyActivityType } from "../lib/types";
import { useActions } from "./Actions";
import { DoneCheckbox } from "./ui/CheckCircle";
import { EmptyState } from "./ui/EmptyState";
import { RowMenu } from "./ui/Menu";
import s from "./Timeline.module.css";

const ICONS: Record<AnyActivityType, typeof StickyNote> = {
  note: StickyNote,
  call: Phone,
  email: Mail,
  stage_change: ArrowRightLeft,
};

function dayLabel(day: Date, now: Date): string {
  const diff = differenceInCalendarDays(now, day);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return format(day, day.getFullYear() === now.getFullYear() ? "EEEE d MMMM" : "EEEE d MMMM yyyy");
}

export function TypeIcon({ type }: { type: AnyActivityType }) {
  const Icon = ICONS[type];
  const style = TYPE_STYLE[type];
  return (
    <span className={s.icon} style={{ background: style.pale, color: style.ink }} aria-hidden>
      <Icon />
    </span>
  );
}

interface TimelineProps {
  activities: Activity[];
  /** The page being viewed: its own link isn't repeated on each entry. */
  context: "contact" | "deal";
}

/** Newest first, grouped by day (R29). */
export function Timeline({ activities, context }: TimelineProps) {
  const actions = useActions();
  const markDone = useMarkDone();
  const now = new Date();
  const today = todayIso(now);

  if (activities.length === 0) {
    return <EmptyState small line="Nothing has happened here yet." />;
  }

  const groups: { label: string; items: Activity[] }[] = [];
  for (const a of activities) {
    const label = dayLabel(parseLocalDateTime(a.occurred_at), now);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.items.push(a);
    else groups.push({ label, items: [a] });
  }

  function toggle(a: Activity, done: boolean) {
    markDone.mutate(
      { id: a.id, done },
      {
        onSuccess: () => toast.success(done ? "Follow-up done" : "Follow-up reopened"),
        onError: (e) => toast.error(errorMessage(e)),
      },
    );
  }

  return (
    <div className={s.timeline}>
      {groups.map((group) => (
        <section key={group.label} aria-label={group.label}>
          <h3 className={s.dayLabel}>{group.label}</h3>
          <ol className={s.entries} style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {group.items.map((a) => {
              const overdue = isOverdue(a, today);
              const showContact = context !== "contact" && a.contact_id;
              const showDeal = context !== "deal" && a.deal_id;
              return (
                <li key={a.id} className={s.entry} data-testid="timeline-entry">
                  <TypeIcon type={a.type} />
                  <div className={s.body}>
                    <div
                      className={`${s.description} ${a.type === "stage_change" ? s.stageText : ""}`}
                    >
                      {a.description}
                    </div>
                    <div className={s.meta}>
                      <span>{TYPE_STYLE[a.type].label}</span>
                      <span className={s.time}>
                        {format(parseLocalDateTime(a.occurred_at), "HH:mm")}
                      </span>
                      {showContact && (
                        <Link to={`/contacts/${a.contact_id}`}>{a.contact_name}</Link>
                      )}
                      {showDeal && <Link to={`/deals/${a.deal_id}`}>{a.deal_name}</Link>}
                    </div>
                    {a.follow_up_date && (
                      <div className={`${s.followUp} ${overdue ? s.overdue : ""}`}>
                        <DoneCheckbox
                          checked={a.done}
                          onChange={(done) => toggle(a, done)}
                          label={a.done ? "Mark not done" : "Mark done"}
                        />
                        <span className={a.done ? s.doneText : undefined}>
                          {overdue ? "Overdue follow-up" : "Follow-up"}{" "}
                          <span className={s.date}>{formatDate(a.follow_up_date)}</span>
                        </span>
                      </div>
                    )}
                  </div>
                  {a.type !== "stage_change" && (
                    <RowMenu
                      label={`Actions for ${TYPE_STYLE[a.type].label.toLowerCase()}`}
                      items={[
                        {
                          label: "Edit",
                          icon: <Pencil aria-hidden />,
                          onSelect: () => actions.editActivity(a),
                        },
                        {
                          label: "Delete",
                          icon: <Trash2 aria-hidden />,
                          danger: true,
                          onSelect: () => actions.deleteActivity(a),
                        },
                      ]}
                    />
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
