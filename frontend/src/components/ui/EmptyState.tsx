import type { ReactNode } from "react";
import s from "./ui.module.css";

export function EmptyState({
  line,
  action,
  small,
}: {
  line: string;
  action?: ReactNode;
  small?: boolean;
}) {
  return (
    <div className={`${s.empty} ${small ? s.emptySmall : ""}`}>
      <p className={s.emptyLine}>{line}</p>
      {action}
    </div>
  );
}

export function Loading({ what = "Loading" }: { what?: string }) {
  return <p className={s.loading}>{what}...</p>;
}

export function LoadError({ error }: { error: unknown }) {
  const message = error instanceof Error ? error.message : "Something went wrong.";
  return (
    <p className={s.loadError} role="alert">
      {message}
    </p>
  );
}
