import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { subDays } from "date-fns";
import { afterEach, expect, it, vi } from "vitest";
import { toLocalSeconds } from "../lib/dates";
import { activity, chooseFrom, Failure, renderPage, serve } from "../test/app";
import { useActions } from "./Actions";
import { Timeline } from "./Timeline";

afterEach(() => vi.unstubAllGlobals());

const call = activity(1, "Talked about price", {
  type: "call",
  contact_id: 4,
  contact_name: "Priya Raman",
  deal_id: 5,
  deal_name: "Fleet tracking",
});

it("groups entries by day, with today and yesterday by name", () => {
  serve({});
  const now = new Date();
  renderPage(
    <Timeline
      context="deal"
      activities={[
        activity(1, "First", { occurred_at: toLocalSeconds(now) }),
        activity(2, "Second", { occurred_at: toLocalSeconds(now) }),
        activity(3, "Third", { occurred_at: toLocalSeconds(subDays(now, 1)) }),
        activity(4, "Fourth"),
      ]}
    />,
  );
  const entries = (day: string) =>
    within(screen.getByRole("region", { name: day })).getAllByTestId("timeline-entry");
  expect(entries("Today")).toHaveLength(2);
  expect(entries("Yesterday")).toHaveLength(1);
  expect(entries("Monday 2 March 2020")[0]).toHaveTextContent("Fourth");
  expect(entries("Monday 2 March 2020")[0]).toHaveTextContent("09:30");
});

it.each([
  ["contact", "Fleet tracking", "Priya Raman"],
  ["deal", "Priya Raman", "Fleet tracking"],
] as const)("on a %s's page, links only to the other record", (context, shown, hidden) => {
  serve({});
  renderPage(<Timeline context={context} activities={[call]} />);
  expect(screen.getByRole("link", { name: shown })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: hidden })).not.toBeInTheDocument();
});

it("has no menu on a stage change", () => {
  serve({});
  const change = activity(1, "Moved from New to Won", { type: "stage_change" });
  renderPage(<Timeline context="deal" activities={[change]} />);
  expect(screen.getByText("Moved from New to Won")).toBeInTheDocument();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});

it("marks an overdue follow-up done", async () => {
  const user = userEvent.setup();
  const server = serve({ "PATCH /activities/1/done": {} });
  const late = { ...call, follow_up_date: "2020-04-01" };
  renderPage(<Timeline context="deal" activities={[late]} />);
  expect(screen.getByText(/Overdue follow-up/)).toHaveTextContent("1 Apr 2020");
  await user.click(screen.getByRole("checkbox", { name: "Mark done" }));
  expect(await screen.findByText("Follow-up done")).toBeInTheDocument();
  expect(server.writes()).toEqual([
    { method: "PATCH", path: "/activities/1/done", body: { done: true } },
  ]);
});

it("reopens a follow-up that's done", async () => {
  const user = userEvent.setup();
  const server = serve({ "PATCH /activities/1/done": {} });
  const done = { ...call, follow_up_date: "2020-04-01", done: true };
  renderPage(<Timeline context="deal" activities={[done]} />);
  expect(screen.queryByText(/Overdue/)).not.toBeInTheDocument();
  await user.click(screen.getByRole("checkbox", { name: "Mark not done" }));
  expect(await screen.findByText("Follow-up reopened")).toBeInTheDocument();
  expect(server.writes()[0].body).toEqual({ done: false });
});

it("says why when a follow-up can't be marked", async () => {
  const user = userEvent.setup();
  serve({ "PATCH /activities/1/done": new Failure(404, "That activity is gone.") });
  renderPage(<Timeline context="deal" activities={[{ ...call, follow_up_date: "2999-04-01" }]} />);
  await user.click(screen.getByRole("checkbox", { name: "Mark done" }));
  expect(await screen.findByText("That activity is gone.")).toBeInTheDocument();
});

it("edits and deletes an entry from its menu", async () => {
  const user = userEvent.setup();
  const server = serve({ "DELETE /activities/1": {} });
  renderPage(<Timeline context="deal" activities={[call]} />);
  await chooseFrom(user, "Actions for call", "Edit");
  const form = await screen.findByRole("dialog", { name: "Edit activity" });
  expect(within(form).getByDisplayValue("Talked about price")).toBeInTheDocument();
  await user.click(within(form).getByRole("button", { name: "Cancel" }));
  await chooseFrom(user, "Actions for call", "Delete");
  await user.click(await screen.findByRole("button", { name: "Delete call" }));
  expect(await screen.findByText("Call deleted")).toBeInTheDocument();
  expect(server.writes()).toEqual([{ method: "DELETE", path: "/activities/1" }]);
});

it("needs ActionsProvider around anything that opens a form", () => {
  function Lost() {
    useActions();
    return null;
  }
  const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
  expect(() => render(<Lost />)).toThrow("useActions must be used inside ActionsProvider");
  quiet.mockRestore();
});
