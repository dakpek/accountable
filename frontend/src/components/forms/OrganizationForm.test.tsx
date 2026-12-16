import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { org, renderWith } from "../../test/render";
import { OrganizationForm } from "./OrganizationForm";
import { stubServer } from "../../test/server";

afterEach(() => vi.unstubAllGlobals());

it("starts on the name and creates an organization", async () => {
  const server = stubServer();
  const onClose = vi.fn();
  const onSaved = vi.fn();
  const user = userEvent.setup();
  renderWith(<OrganizationForm onClose={onClose} onSaved={onSaved} />);
  expect(screen.getByRole("dialog", { name: "New organization" })).toBeInTheDocument();
  expect(screen.getByLabelText(/Name/)).toHaveFocus();

  await user.keyboard("  Harbor Retail ");
  await user.type(screen.getByLabelText("Industry"), "Retail");
  await user.click(screen.getByRole("button", { name: "Save" }));

  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  expect(onSaved.mock.calls[0][0]).toMatchObject({ name: "Harbor Retail" });
  expect(server.saves()).toEqual([
    {
      url: "/api/organizations",
      method: "POST",
      body: { name: "Harbor Retail", industry: "Retail", website: "", notes: "" },
    },
  ]);
});

it("edits an organization without selecting its name", async () => {
  const server = stubServer();
  const onClose = vi.fn();
  const user = userEvent.setup();
  renderWith(<OrganizationForm organization={org(3, "Harbor Retail")} onClose={onClose} />);
  const name = screen.getByLabelText<HTMLInputElement>(/Name/);
  expect(name).toHaveFocus();
  expect(name.selectionStart).toBe(name.selectionEnd);

  await user.type(screen.getByLabelText("Notes"), "Met at the trade show");
  await user.click(screen.getByRole("button", { name: "Save" }));

  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  expect(server.saves()[0]).toMatchObject({
    url: "/api/organizations/3",
    method: "PUT",
    body: { name: "Harbor Retail", notes: "Met at the trade show" },
  });
});

it("asks for a name before it saves", async () => {
  const server = stubServer();
  const user = userEvent.setup();
  renderWith(<OrganizationForm onClose={() => {}} />);
  await user.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Enter a name");
  expect(screen.getByLabelText(/Name/)).toBeInvalid();
  expect(server.saves()).toEqual([]);
});

it("stays open with the server's message when the save fails", async () => {
  stubServer({ status: 409, body: { detail: "Another organization has that name." } });
  const onClose = vi.fn();
  const user = userEvent.setup();
  renderWith(<OrganizationForm organization={org(3, "Harbor Retail")} onClose={onClose} />);
  await user.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Another organization has that name.");
  expect(onClose).not.toHaveBeenCalled();
});

it.each(["Cancel", "Close"])("closes without saving on %s", async (button) => {
  const server = stubServer();
  const onClose = vi.fn();
  const user = userEvent.setup();
  renderWith(<OrganizationForm onClose={onClose} />);
  await user.click(screen.getByRole("button", { name: button }));
  expect(onClose).toHaveBeenCalledOnce();
  expect(server.saves()).toEqual([]);
});
