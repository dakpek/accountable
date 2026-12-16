import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import type { ReactNode } from "react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { Toaster } from "sonner";
import { vi } from "vitest";
import { ActionsProvider } from "../components/Actions";
import type { Activity, Deal } from "../lib/types";

/** Helpers for the page tests: a stand-in for the API, and a page with its providers. */

export interface Call {
  method: string;
  path: string;
  body: unknown;
}

export class Failure {
  constructor(
    readonly status: number,
    readonly detail: string,
  ) {}
}

const EMPTY_LISTS = {
  "GET /organizations": [],
  "GET /contacts": [],
  "GET /deals": [],
  "GET /activities": [],
};

/** Replies by "METHOD /path", and 404s the rest. Change `replies` to change what comes next. */
export function serve(given: Record<string, unknown>) {
  const replies: Record<string, unknown> = { ...EMPTY_LISTS, ...given };
  const calls: Call[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      const method = String(init.method);
      const path = url.replace(/^\/api/, "");
      calls.push({ method, path, body: init.body ? JSON.parse(String(init.body)) : undefined });
      const reply = replies[`${method} ${path}`] ?? new Failure(404, "Not found.");
      if (reply instanceof Failure)
        return new Response(JSON.stringify({ detail: reply.detail }), { status: reply.status });
      if (method === "DELETE") return new Response(null, { status: 204 });
      return new Response(JSON.stringify(reply));
    }),
  );
  return { replies, writes: () => calls.filter((c) => c.method !== "GET") };
}

function Address() {
  return <output aria-label="Address">{useLocation().pathname}</output>;
}

export function address() {
  return screen.getByLabelText("Address").textContent;
}

/** Show a page at an address. Links elsewhere change the address and show nothing. */
export function renderPage(page: ReactNode, at = "/", route = "*") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[at]}>
        <ActionsProvider>
          <Routes>
            <Route path={route} element={page} />
            {route !== "*" && <Route path="*" element={null} />}
          </Routes>
        </ActionsProvider>
        <Address />
      </MemoryRouter>
      <Toaster />
    </QueryClientProvider>,
  );
}

/** Choose from a row's or an entry's "..." menu. */
export async function chooseFrom(user: UserEvent, menu: string, item: string) {
  await user.click(await screen.findByRole("button", { name: menu }));
  await user.click(await screen.findByRole("menuitem", { name: item }));
}

export function deal(id: number, name: string, more: Partial<Deal> = {}): Deal {
  return {
    id,
    name,
    organization_id: 1,
    organization_name: "Ferrous Works",
    contact_id: null,
    contact_name: null,
    stage: "new",
    value: 1000,
    probability: 10,
    close_date: "2999-01-31",
    lost_reason: "",
    position: 0,
    ...more,
  };
}

export function activity(id: number, description: string, more: Partial<Activity> = {}): Activity {
  return {
    id,
    type: "note",
    contact_id: null,
    contact_name: null,
    deal_id: null,
    deal_name: null,
    description,
    occurred_at: "2020-03-02T09:30:00",
    follow_up_date: null,
    done: false,
    from_stage: null,
    to_stage: null,
    ...more,
  };
}
