import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import s from "./layout.module.css";

interface PageHeaderProps {
  title: ReactNode;
  line?: ReactNode;
  actions?: ReactNode;
  back?: { to: string; label: string };
}

export function PageHeader({ title, line, actions, back }: PageHeaderProps) {
  return (
    <header className={s.pageHeader}>
      <div>
        {back && (
          <Link to={back.to} className={s.back}>
            <ChevronLeft aria-hidden />
            {back.label}
          </Link>
        )}
        <h1 className={s.pageTitle}>{title}</h1>
        {line && <div className={s.pageLine}>{line}</div>}
      </div>
      {actions && <div className={s.pageActions}>{actions}</div>}
    </header>
  );
}
