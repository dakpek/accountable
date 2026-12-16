import { Link } from "react-router";
import { relativeTime } from "../../lib/format";
import { TYPE_STYLE } from "../../lib/stages";
import type { Activity } from "../../lib/types";
import { EmptyState } from "../ui/EmptyState";
import { Panel } from "../ui/Panel";
import s from "./dashboard.module.css";

/** The 10 newest activities and stage changes (R43). */
export function RecentActivity({ items }: { items: Activity[] }) {
  const now = new Date();
  return (
    <Panel title="Recent activity" aria-label="Recent activity">
      {items.length === 0 ? (
        <EmptyState small line="Nothing has happened yet." />
      ) : (
        <ol className={s.feed}>
          {items.map((a) => {
            const style = TYPE_STYLE[a.type];
            const onContact = a.type !== "stage_change" && a.contact_id;
            return (
              <li
                key={a.id}
                className={s.ev}
                style={{ ["--dot" as string]: style.color }}
                data-testid="recent-entry"
              >
                <div className={s.evText}>{a.description}</div>
                <div className={s.evMeta}>
                  {style.label} on{" "}
                  {onContact ? (
                    <Link to={`/contacts/${a.contact_id}`}>{a.contact_name}</Link>
                  ) : (
                    <Link to={`/deals/${a.deal_id}`}>{a.deal_name}</Link>
                  )}
                  , {relativeTime(a.occurred_at, now)}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </Panel>
  );
}
