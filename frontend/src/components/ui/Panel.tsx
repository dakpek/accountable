import { useId, type ReactNode } from "react";
import s from "./ui.module.css";

interface PanelProps {
  title?: ReactNode;
  sub?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
  "aria-label"?: string;
}

/** A white panel. Its title names it for screen readers. */
export function Panel({ title, sub, actions, children, className, ...rest }: PanelProps) {
  const id = useId();
  const label = rest["aria-label"];
  return (
    <section
      className={`${s.panel} ${className ?? ""}`}
      aria-label={label}
      aria-labelledby={!label && title ? id : undefined}
    >
      {(title || actions) && (
        <div className={s.panelHead}>
          <div>
            {title && (
              <h2 className={s.panelTitle} id={id}>
                {title}
              </h2>
            )}
            {sub && <div className={s.panelSub}>{sub}</div>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}
