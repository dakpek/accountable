import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { contact, org, renderWith } from "../../test/render";
import { ContactForm } from "./ContactForm";
import { stubServer } from "../../test/server";

const organizations = [org(1, "Kestrel Capital"), org(2, "Ferrous Works")];

afterEach(() => vi.unstubAllGlobals());

it("starts on the name and creates a contact at the chosen organization", async () => {
  const server = stubServer();
  const onClose = vi.fn();
  const onSaved = vi.fn();
  const user = userEvent.setup();
  renderWith(<ContactForm onClose={onClose} onSaved={onSaved} />, { organizations });
  expect(screen.getByLabelText(/Name/)).toHaveFocus();
  expect(screen.getByRole("radio", { name: "Lead" })).toBeChecked();

  await user.keyboard("Priya Raman");
  await user.click(screen.getByRole("combobox", { name: "Organization" }));
  await user.click(screen.getByRole("option", { name: "Ferrous Works" }));
  await user.click(screen.getByRole("radio", { name: "Customer" }));
  await user.click(screen.getByRole("button", { name: "Save" }));

  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  expect(onSaved.mock.calls[0][0]).toMatchObject({ name: "Priya Raman" });
  expect(server.saves()).toEqual([
    {
      url: "/api/contacts",
      method: "POST",
      body: {
        name: "Priya Raman",
        email: "",
        phone: "",
        job_title: "",
        organization_id: 2,
        status: "customer",
      },
    },
  ]);
});

it("starts from the given organization and status", () => {
  renderWith(
    <ContactForm defaults={{ organization_id: 1, status: "qualified" }} onClose={() => {}} />,
    { organizations },
  );
  expect(screen.getByRole("combobox", { name: "Organization" })).toHaveTextContent(
    "Kestrel Capital",
  );
  expect(screen.getByRole("radio", { name: "Qualified" })).toBeChecked();
});

it("ignores the defaults when editing, so a contact without an organization stays that way", async () => {
  const server = stubServer();
  const onClose = vi.fn();
  const user = userEvent.setup();
  renderWith(
    <ContactForm
      contact={{ ...contact(30, "Free Lancer", null), status: "customer" }}
      defaults={{ organization_id: 1 }}
      onClose={onClose}
    />,
    { organizations },
  );
  expect(screen.getByRole("dialog", { name: "Edit contact" })).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  expect(server.saves()[0]).toMatchObject({
    url: "/api/contacts/30",
    method: "PUT",
    body: { name: "Free Lancer", organization_id: null, status: "customer" },
  });
});

it("rejects an email address that can't be right", async () => {
  const server = stubServer();
  const user = userEvent.setup();
  renderWith(<ContactForm contact={contact(1, "Priya Raman", null)} onClose={() => {}} />);
  await user.type(screen.getByLabelText("Email"), "priya");
  await user.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Enter an email address");
  expect(server.saves()).toEqual([]);
});

it("links to the deals in the way of a change, and closes when one is followed", async () => {
  stubServer({
    status: 409,
    body: {
      detail: "Priya Raman is the main contact on a deal.",
      blocking_deals: [{ id: 5, name: "Risk reports" }],
    },
  });
  const onClose = vi.fn();
  const user = userEvent.setup();
  renderWith(<ContactForm contact={contact(10, "Priya Raman", 1)} onClose={onClose} />, {
    organizations,
  });
  await user.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("is the main contact on a deal");
  expect(onClose).not.toHaveBeenCalled();
  const link = screen.getByRole("link", { name: "Risk reports" });
  expect(link).toHaveAttribute("href", "/deals/5");
  await user.click(link);
  expect(onClose).toHaveBeenCalledOnce();
});
