import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import App from "./App";
import { activity, deal, Failure, serve } from "./test/app";
import { contact, org } from "./test/render";

afterEach(() => vi.unstubAllGlobals());

// App keeps one query cache, so this test comes first, while the cache is empty.
it("asks again once when the server fails, but not for a missing record", async () => {
  serve({ "GET /deals/1": new Failure(500, "The database is locked.") });
  window.history.pushState({}, "", "/deals/1");
  const first = render(<App />);
  const asked = (path: string) =>
    vi.mocked(fetch).mock.calls.filter(([url]) => url === `/api${path}`).length;
  expect(await screen.findByRole("alert", {}, { timeout: 4000 })).toHaveTextContent(
    "The database is locked.",
  );
  expect(asked("/deals/1")).toBe(2);
  first.unmount();

  window.history.pushState({}, "", "/deals/2");
  render(<App />);
  expect(await screen.findByText(/That deal doesn't exist/)).toBeInTheDocument();
  expect(asked("/deals/2")).toBe(1);
});

it("has a sidebar with counts that goes to each section", async () => {
  // A minute later, so the lists cached by the test above are fetched again.
  vi.useFakeTimers({ now: Date.now() + 60_000, toFake: ["Date"] });
  const user = userEvent.setup();
  serve({
    "GET /organizations": [org(1, "Ferrous Works")],
    "GET /contacts": [contact(1, "Priya Raman", 1), contact(2, "Alan Osei", 1)],
    "GET /deals": [deal(1, "A"), deal(2, "B"), deal(3, "C", { stage: "won" })],
    "GET /activities": [
      activity(1, "Late", { follow_up_date: "2020-01-01" }),
      activity(2, "Done", { follow_up_date: "2020-01-01", done: true }),
    ],
  });
  window.history.pushState({}, "", "/nowhere");
  render(<App />);
  vi.useRealTimers();
  expect(screen.getByText("There's no page here.")).toBeInTheDocument();
  const nav = screen.getByRole("navigation", { name: "Main" });
  expect(await within(nav).findByLabelText("2 open deals")).toBeInTheDocument();
  expect(within(nav).getByLabelText("3 deals")).toBeInTheDocument();
  expect(await within(nav).findByLabelText("2 contacts")).toBeInTheDocument();
  expect(await within(nav).findByLabelText("1 organizations")).toBeInTheDocument();
  expect(await within(nav).findByLabelText("1 overdue follow-ups")).toBeInTheDocument();
  for (const section of ["Deals", "Contacts", "Organizations"]) {
    await user.click(within(nav).getByRole("link", { name: new RegExp(`^${section}`) }));
    expect(screen.getByRole("heading", { level: 1, name: section })).toBeInTheDocument();
  }
});

it("has the light and dark mode button in the sidebar on every kind of page (R50)", async () => {
  serve({
    "GET /deals": [deal(1, "Data warehouse")],
    "GET /deals/1": { ...deal(1, "Data warehouse"), timeline: [] },
  });
  const pages: [string, () => Promise<unknown>][] = [
    ["/", () => screen.findByRole("button", { name: /Log activity/ })],
    ["/deals", () => screen.findByRole("heading", { level: 1, name: "Deals" })],
    ["/deals/1", () => screen.findByRole("heading", { level: 1, name: /Data warehouse/ })],
    ["/deals/99", () => screen.findByText(/That deal doesn't exist/)],
  ];
  for (const [at, ready] of pages) {
    window.history.pushState({}, "", at);
    const page = render(<App />);
    await ready();
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(within(nav).getByRole("button", { name: "Dark mode" })).toBeInTheDocument();
    page.unmount();
  }
});
