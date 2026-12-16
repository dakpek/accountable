import type { QueryClient } from "@tanstack/react-query";

export const keys = {
  organizations: ["organizations"] as const,
  organization: (id: number) => ["organizations", id] as const,
  contacts: ["contacts"] as const,
  contact: (id: number) => ["contacts", id] as const,
  deals: ["deals"] as const,
  deal: (id: number) => ["deals", id] as const,
  activities: ["activities"] as const,
  dashboard: ["dashboard"] as const,
};

type Resource = "organization" | "contact" | "deal" | "activity";
type Group = "organizations" | "contacts" | "deals" | "activities" | "dashboard";

/**
 * What to refetch after a change to each kind of record. Lists, record pages,
 * timelines, the pipeline and the dashboard all show linked data, so a change
 * reaches most of them. Each group key is a prefix: it covers the list and
 * every record page of that kind.
 */
const related: Record<Resource, Group[]> = {
  // Deleting an organization takes its contacts, deals and activities with it.
  organization: ["organizations", "contacts", "deals", "activities", "dashboard"],
  // Contacts show on deals (main contact), timelines and organization counts.
  contact: ["contacts", "organizations", "deals", "activities", "dashboard"],
  // Deals show on organizations (open value), contact pages, timelines and the dashboard.
  deal: ["deals", "organizations", "contacts", "activities", "dashboard"],
  // Activities show on timelines (contact and deal pages) and the dashboard.
  activity: ["activities", "contacts", "deals", "dashboard"],
};

export async function invalidateAfter(client: QueryClient, resource: Resource): Promise<void> {
  await Promise.all(
    related[resource].map((group) => client.invalidateQueries({ queryKey: [group] })),
  );
}
