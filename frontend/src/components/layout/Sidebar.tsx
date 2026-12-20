import { Building2, DollarSign, Kanban, LayoutDashboard, UserRound } from "lucide-react";
import type { ReactNode } from "react";
import { NavLink } from "react-router";
import { useActivities } from "../../api/activities";
import { useContacts } from "../../api/contacts";
import { useDeals } from "../../api/deals";
import { useOrganizations } from "../../api/organizations";
import { isOverdue, todayIso } from "../../lib/dates";
import { isOpen } from "../../lib/stages";
import s from "./layout.module.css";
import { ThemeToggle } from "./ThemeToggle";

function Item({
  to,
  icon,
  label,
  extra,
  end,
}: {
  to: string;
  icon: ReactNode;
  label: string;
  extra: ReactNode;
  end?: boolean;
}) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) => `${s.navItem} ${isActive ? s.active : ""}`}
    >
      {icon}
      {label}
      {extra}
    </NavLink>
  );
}

function Count({ value, label }: { value: number | undefined; label: string }) {
  if (value === undefined) return null;
  return (
    <span className={s.count} aria-label={label}>
      {value}
    </span>
  );
}

export function Sidebar() {
  const deals = useDeals().data;
  const contacts = useContacts().data;
  const organizations = useOrganizations().data;
  const activities = useActivities().data;
  const today = todayIso();
  const overdue = activities?.filter((a) => isOverdue(a, today)).length ?? 0;
  const open = deals?.filter((d) => isOpen(d.stage)).length;

  return (
    <nav className={s.sidebar} aria-label="Main">
      <NavLink to="/" className={s.brand} aria-label="Accountable, go to the dashboard">
        <span className={s.mark} aria-hidden>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="var(--mark-tick)"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M5 13l4 4L19 7" />
          </svg>
        </span>
        <span>
          <b className={s.wordmark}>Accountable</b>
          <span className={s.tagline}>Sales, in order.</span>
        </span>
      </NavLink>
      <Item
        to="/"
        end
        icon={<LayoutDashboard aria-hidden />}
        label="Dashboard"
        extra={
          overdue > 0 ? (
            <span className={s.alert} aria-label={`${overdue} overdue follow-ups`}>
              {overdue}
            </span>
          ) : null
        }
      />
      <Item
        to="/pipeline"
        icon={<Kanban aria-hidden />}
        label="Pipeline"
        extra={<Count value={open} label={`${open} open deals`} />}
      />
      <Item
        to="/deals"
        icon={<DollarSign aria-hidden />}
        label="Deals"
        extra={<Count value={deals?.length} label={`${deals?.length} deals`} />}
      />
      <Item
        to="/contacts"
        icon={<UserRound aria-hidden />}
        label="Contacts"
        extra={<Count value={contacts?.length} label={`${contacts?.length} contacts`} />}
      />
      <Item
        to="/organizations"
        icon={<Building2 aria-hidden />}
        label="Organizations"
        extra={
          <Count value={organizations?.length} label={`${organizations?.length} organizations`} />
        }
      />
      <ThemeToggle />
    </nav>
  );
}
