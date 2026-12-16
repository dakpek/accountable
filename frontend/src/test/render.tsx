import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router";
import { keys } from "../api/keys";
import type { Contact, Deal, Organization } from "../lib/types";

export function org(id: number, name: string): Organization {
  return {
    id,
    name,
    website: "",
    industry: "",
    notes: "",
    contact_count: 0,
    open_deal_count: 0,
    open_value: 0,
  };
}

export function contact(id: number, name: string, organization_id: number | null): Contact {
  return {
    id,
    name,
    email: "",
    phone: "",
    job_title: "",
    organization_id,
    organization_name: null,
    status: "lead",
  };
}

/** Render with a router and a query cache filled with the given lists, so nothing is fetched. */
export function renderWith(
  ui: ReactElement,
  data: { organizations?: Organization[]; contacts?: Contact[]; deals?: Deal[] } = {},
) {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  client.setQueryData(keys.organizations, data.organizations ?? []);
  client.setQueryData(keys.contacts, data.contacts ?? []);
  client.setQueryData(keys.deals, data.deals ?? []);
  client.setQueryData(keys.activities, []);
  return {
    client,
    ...render(
      <QueryClientProvider client={client}>
        <MemoryRouter>{ui}</MemoryRouter>
      </QueryClientProvider>,
    ),
  };
}
