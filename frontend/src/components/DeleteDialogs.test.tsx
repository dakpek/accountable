import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { Failure, renderPage, serve } from "../test/app";
import { renderWith } from "../test/render";
import { DeleteContactDialog, DeleteDealDialog, DeleteOrganizationDialog } from "./DeleteDialogs";

function reply(status: number, body: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify(body), { status })),
  );
}

afterEach(() => vi.unstubAllGlobals());

test("an organization can be deleted once the counts are shown", async () => {
  reply(200, { contacts: 3, deals: 1, activities: 14 });
  renderWith(
    <DeleteOrganizationDialog organization={{ id: 1, name: "Ferrous Works" }} onClose={() => {}} />,
  );
  expect(screen.getByRole("button", { name: "Delete organization" })).toBeDisabled();
  expect(
    await screen.findByText("This also deletes 3 contacts, 1 deal and 14 activities."),
  ).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Delete organization" })).toBeEnabled();
});

test.each([
  [
    "Delete organization",
    <DeleteOrganizationDialog organization={{ id: 1, name: "Ferrous Works" }} onClose={() => {}} />,
  ],
  [
    "Delete contact",
    <DeleteContactDialog contact={{ id: 1, name: "Priya Raman" }} onClose={() => {}} />,
  ],
])("%s stays off and says why when the linked records can't be checked", async (label, dialog) => {
  reply(500, {});
  renderWith(dialog);
  await waitFor(() =>
    expect(screen.getByRole("alert")).toHaveTextContent("The linked records couldn't be checked"),
  );
  expect(screen.getByRole("button", { name: label })).toBeDisabled();
});

test.each([
  [1, "Priya Raman is the main contact on 1 deal. Give it another contact first."],
  [2, "Priya Raman is the main contact on 2 deals. Give each one another contact first."],
])("a contact on %i deals can't be deleted, and the deals are listed", async (count, text) => {
  const user = userEvent.setup();
  const onClose = vi.fn();
  const deals = [
    { id: 5, name: "Fleet tracking" },
    { id: 6, name: "Patient portal" },
  ].slice(0, count);
  serve({ "GET /contacts/1/delete-impact": { blocking_deals: deals, activities: 0 } });
  renderPage(<DeleteContactDialog contact={{ id: 1, name: "Priya Raman" }} onClose={onClose} />);
  expect(await screen.findByText(text)).toBeInTheDocument();
  expect(screen.getAllByRole("link")).toHaveLength(count);
  expect(screen.queryByRole("button", { name: "Delete contact" })).not.toBeInTheDocument();
  await user.click(screen.getByRole("link", { name: "Fleet tracking" }));
  expect(onClose).toHaveBeenCalled();
});

test("a failed delete says why and keeps the dialog open", async () => {
  const user = userEvent.setup();
  const onClose = vi.fn();
  serve({ "DELETE /deals/1": new Failure(500, "The database is locked.") });
  renderPage(<DeleteDealDialog deal={{ id: 1, name: "Fleet tracking" }} onClose={onClose} />);
  await user.click(screen.getByRole("button", { name: "Delete deal" }));
  expect(await screen.findByText("The database is locked.")).toBeInTheDocument();
  expect(onClose).not.toHaveBeenCalled();
  await user.keyboard("{Escape}");
  expect(onClose).toHaveBeenCalled();
});
