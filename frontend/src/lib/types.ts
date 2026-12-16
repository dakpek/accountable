export type Stage = "new" | "qualified" | "proposal" | "negotiation" | "won" | "lost";
export type Status = "lead" | "qualified" | "customer";
export type ActivityType = "note" | "call" | "email";
export type AnyActivityType = ActivityType | "stage_change";

export interface Organization {
  id: number;
  name: string;
  website: string;
  industry: string;
  notes: string;
  contact_count: number;
  open_deal_count: number;
  open_value: number;
}

export interface Contact {
  id: number;
  name: string;
  email: string;
  phone: string;
  job_title: string;
  organization_id: number | null;
  organization_name: string | null;
  status: Status;
}

export interface Deal {
  id: number;
  name: string;
  organization_id: number;
  organization_name: string;
  contact_id: number | null;
  contact_name: string | null;
  stage: Stage;
  value: number;
  probability: number;
  close_date: string;
  lost_reason: string;
  position: number;
}

export interface Activity {
  id: number;
  type: AnyActivityType;
  contact_id: number | null;
  contact_name: string | null;
  deal_id: number | null;
  deal_name: string | null;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  done: boolean;
  from_stage: Stage | null;
  to_stage: Stage | null;
}

export interface OrganizationDetail extends Organization {
  contacts: Contact[];
  deals: Deal[];
}

export interface ContactDetail extends Contact {
  organization: Organization | null;
  deals: Deal[];
  timeline: Activity[];
}

export interface DealDetail extends Deal {
  timeline: Activity[];
}

export interface DealRef {
  id: number;
  name: string;
}

export interface OrganizationImpact {
  contacts: number;
  deals: number;
  activities: number;
}

export interface ContactImpact {
  blocking_deals: DealRef[];
  activities: number;
}

export interface Dashboard {
  today: string;
  summary: {
    won_count: number;
    won_value: number;
    open_count: number;
    open_value: number;
    expected_revenue: number;
    overdue_follow_ups: number;
  };
  facts: {
    win_rate: number | null;
    won_12_months: number;
    lost_12_months: number;
    change_on_last_month: number | null;
    last_month_label: string;
    late_deals: number;
  };
  months: {
    month: string;
    label: string;
    revenue: number;
    won: number;
    lost: number;
    current: boolean;
  }[];
  funnel: { stage: Stage; value: number; count: number }[];
  pipeline: { stage: Stage; count: number; value: number; expected_revenue: number }[];
  follow_ups: { overdue: Activity[]; today: Activity[]; upcoming: Activity[] };
  recent: Activity[];
}
