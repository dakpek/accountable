import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Activity } from "../../lib/types";
import { renderWith } from "../../test/render";
import { FollowUps } from "./FollowUps";

function followUp(id: number, follow_up_date: string): Activity {
  return {
    id, type: "call", contact_id: 1, contact_name: "Priya Raman", deal_id: null, deal_name: null, description: `Task ${id}`,
    occurred_at: "2026-12-10T10:00:00", follow_up_date, done: false, from_stage: null, to_stage: null,
  };
}

it("shows every hidden follow-up, including today's", async () => {
  const today = [1, 2, 3, 4, 5].map((id) => followUp(id, "2026-12-15"));
  renderWith(<FollowUps followUps={{ overdue: [], today, upcoming: [followUp(6, "2026-12-18")] }} />);
  expect(screen.getAllByTestId("follow-up")).toHaveLength(4);
  await userEvent.setup().click(screen.getByRole("button", { name: "2 more in the next 14 days" }));
  expect(screen.getAllByTestId("follow-up")).toHaveLength(6);
  expect(screen.getByText("Task 5")).toBeInTheDocument();
});
