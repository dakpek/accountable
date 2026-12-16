import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Activity } from "../../lib/types";
import { renderWith } from "../../test/render";
import { FollowUps } from "./FollowUps";

function followUp(id: number, follow_up_date: string): Activity {
  return {
    id,
    type: "call",
    contact_id: 1,
    contact_name: "Priya Raman",
    deal_id: null,
    deal_name: null,
    description: `Task ${id}`,
    occurred_at: "2026-12-10T10:00:00",
    follow_up_date,
    done: false,
    from_stage: null,
    to_stage: null,
  };
}

it("shows every hidden follow-up, including today's", async () => {
  const today = [1, 2, 3, 4, 5].map((id) => followUp(id, "2026-12-15"));
  renderWith(
    <FollowUps followUps={{ overdue: [], today, upcoming: [followUp(6, "2026-12-18")] }} />,
  );
  expect(screen.getAllByTestId("follow-up")).toHaveLength(4);
  await userEvent.setup().click(screen.getByRole("button", { name: "2 more in the next 14 days" }));
  expect(screen.getAllByTestId("follow-up")).toHaveLength(6);
  expect(screen.getByText("Task 5")).toBeInTheDocument();
});

it("brings back every follow-up the server refused, even when ticked quickly", async () => {
  const refusals: (() => void)[] = [];
  const refused = () => new Response('{"detail":"Not saved"}', { status: 500 });
  vi.stubGlobal(
    "fetch",
    vi.fn(() => new Promise<Response>((resolve) => refusals.push(() => resolve(refused())))),
  );
  const overdue = [followUp(1, "2026-12-01"), followUp(2, "2026-12-02")];
  renderWith(<FollowUps followUps={{ overdue, today: [], upcoming: [] }} />);
  const user = userEvent.setup();
  await user.click(screen.getByRole("checkbox", { name: "Mark done: Task 1" }));
  await user.click(screen.getByRole("checkbox", { name: "Mark done: Task 2" }));
  expect(screen.queryAllByTestId("follow-up")).toHaveLength(0);
  await waitFor(() => expect(refusals).toHaveLength(2));
  refusals.forEach((refuse) => refuse());
  await waitFor(() => expect(screen.getAllByTestId("follow-up")).toHaveLength(2));
  vi.unstubAllGlobals();
});

describe("the tabs", () => {
  const followUps = {
    overdue: [followUp(1, "2026-12-01")],
    today: [followUp(2, "2026-12-15")],
    upcoming: [followUp(3, "2026-12-18")],
  };
  const shown = () => screen.queryAllByTestId("follow-up").map((row) => row.textContent);

  it("narrow the list to one group, and show everything again when clicked twice", async () => {
    renderWith(<FollowUps followUps={followUps} />);
    const user = userEvent.setup();
    expect(screen.getByText("Coming up")).toBeInTheDocument();

    await user.click(screen.getByRole("radio", { name: "Overdue 1" }));
    expect(shown()).toEqual([expect.stringContaining("Task 1")]);
    await user.click(screen.getByRole("radio", { name: "Today 1" }));
    expect(shown()).toEqual([expect.stringMatching(/Task 2.*Today/)]);
    await user.click(screen.getByRole("radio", { name: "Next 14 days 1" }));
    expect(shown()).toEqual([expect.stringContaining("Task 3")]);
    await user.click(screen.getByRole("radio", { name: "Next 14 days 1" }));
    expect(shown()).toHaveLength(3);
  });

  it("say so when there is nothing to show", async () => {
    renderWith(<FollowUps followUps={{ overdue: [], today: [], upcoming: [] }} />);
    expect(screen.getByText("Nothing to follow up on.")).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("radio", { name: "Overdue 0" }));
    expect(screen.getByText("Nothing is overdue.")).toBeInTheDocument();
  });
});

it("links to the contact and the deal", () => {
  const linked = { ...followUp(1, "2026-12-01"), deal_id: 7, deal_name: "Data platform" };
  renderWith(<FollowUps followUps={{ overdue: [linked], today: [], upcoming: [] }} />);
  expect(screen.getByRole("link", { name: "Priya Raman" })).toHaveAttribute("href", "/contacts/1");
  expect(screen.getByRole("link", { name: "Data platform" })).toHaveAttribute("href", "/deals/7");
});
