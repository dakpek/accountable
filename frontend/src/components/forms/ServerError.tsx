import { Link } from "react-router";
import { ApiError } from "../../api/client";
import type { DealRef } from "../../lib/types";
import s from "./forms.module.css";

/** A save that the server refused, in its own words, with links to any deals in the way. */
export function ServerError({ error, onNavigate }: { error: unknown; onNavigate?: () => void }) {
  if (!error) return null;
  const message = error instanceof Error ? error.message : "Something went wrong. Try again.";
  const deals =
    error instanceof ApiError ? (error.body.blocking_deals as DealRef[] | undefined) : undefined;
  return (
    <div className={s.serverError} role="alert">
      {message}
      {deals && deals.length > 0 && (
        <ul>
          {deals.map((d) => (
            <li key={d.id}>
              <Link to={`/deals/${d.id}`} onClick={onNavigate}>
                {d.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
