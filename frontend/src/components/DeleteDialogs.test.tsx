import { screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { renderWith } from "../test/render";
import { DeleteContactDialog, DeleteOrganizationDialog } from "./DeleteDialogs";

function reply(status: number, body: unknown) {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status })));
}

afterEach(() => vi.unstubAllGlobals());

test("an organization can be deleted once the counts are shown", async () => {
  reply(200, { contacts: 3, deals: 1, activities: 14 });
  renderWith(<DeleteOrganizationDialog organization={{ id: 1, name: "Ferrous Works" }} onClose={() => {}} />);
  expect(screen.getByRole("button", { name: "Delete organization" })).toBeDisabled();
  expect(await screen.findByText("This also deletes 3 contacts, 1 deal and 14 activities.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Delete organization" })).toBeEnabled();
});

test.each([
  ["Delete organization", <DeleteOrganizationDialog organization={{ id: 1, name: "Ferrous Works" }} onClose={() => {}} />],
  ["Delete contact", <DeleteContactDialog contact={{ id: 1, name: "Priya Raman" }} onClose={() => {}} />],
])("%s stays off and says why when the linked records can't be checked", async (label, dialog) => {
  reply(500, {});
  renderWith(dialog);
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("The linked records couldn't be checked"));
  expect(screen.getByRole("button", { name: label })).toBeDisabled();
});
