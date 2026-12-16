import { screen } from "@testing-library/react";
import type { Activity } from "../../lib/types";
import { renderWith } from "../../test/render";
import { RecentActivity } from "./RecentActivity";

const call: Activity = {
  id: 1,
  type: "call",
  contact_id: 3,
  contact_name: "Priya Raman",
  deal_id: 7,
  deal_name: "Data platform",
  description: "Talked about pricing",
  occurred_at: "2020-03-04T10:00:00",
  follow_up_date: null,
  done: false,
  from_stage: null,
  to_stage: null,
};

it("links a logged activity to its contact, and a stage change to its deal", () => {
  const change: Activity = { ...call, id: 2, type: "stage_change", description: "Moved to Won" };
  renderWith(<RecentActivity items={[call, change]} />);
  const [first, second] = screen.getAllByTestId("recent-entry");
  expect(first).toHaveTextContent("Talked about pricingCall on Priya Raman, 4 Mar 2020");
  expect(second).toHaveTextContent("Moved to WonStage change on Data platform, 4 Mar 2020");
  expect(screen.getByRole("link", { name: "Priya Raman" })).toHaveAttribute("href", "/contacts/3");
  expect(screen.getByRole("link", { name: "Data platform" })).toHaveAttribute("href", "/deals/7");
});

it("links an activity without a contact to its deal", () => {
  renderWith(<RecentActivity items={[{ ...call, contact_id: null, contact_name: null }]} />);
  expect(screen.getByRole("link", { name: "Data platform" })).toHaveAttribute("href", "/deals/7");
});

it("says so when nothing has happened", () => {
  renderWith(<RecentActivity items={[]} />);
  expect(screen.getByText("Nothing has happened yet.")).toBeInTheDocument();
});
