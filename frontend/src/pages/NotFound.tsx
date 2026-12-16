import { Link } from "react-router";
import { EmptyState } from "../components/ui/EmptyState";

export function NotFound() {
  return (
    <EmptyState line="There's no page here." action={<Link to="/">Go to the dashboard</Link>} />
  );
}

export function MissingRecord({ what, to, label }: { what: string; to: string; label: string }) {
  return (
    <EmptyState
      line={`That ${what} doesn't exist. It may have been deleted.`}
      action={<Link to={to}>{label}</Link>}
    />
  );
}
