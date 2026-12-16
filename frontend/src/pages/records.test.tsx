import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ContactDetail, DealDetail, OrganizationDetail } from "../lib/types";
import { contact, org } from "../test/render";
import { ContactPage } from "./ContactPage";
import { DealPage } from "./DealPage";
import { OrganizationPage } from "./OrganizationPage";
import { activity, address, deal, Failure, renderPage, serve } from "../test/app";

afterEach(() => vi.unstubAllGlobals());

const PAGES = {
  organization: <OrganizationPage />,
  contact: <ContactPage />,
  deal: <DealPage />,
};

function open(what: keyof typeof PAGES, id: number | string = 1) {
  renderPage(PAGES[what], `/${what}s/${id}`, `/${what}s/:id`);
}

describe.each(["organization", "contact", "deal"] as const)("the %s page", (what) => {
  it("says so when the record doesn't exist, with a way back", async () => {
    const user = userEvent.setup();
    serve({});
    open(what, 99);
    expect(screen.getByText("Loading...")).toBeInTheDocument();
    expect(
      await screen.findByText(`That ${what} doesn't exist. It may have been deleted.`),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: `Back to ${what}s` }));
    expect(address()).toBe(`/${what}s`);
  });

  it("treats an address that can't be a record as missing, without asking the server", () => {
    serve({});
    open(what, "abc");
    expect(screen.getByText(/doesn't exist/)).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("shows the server's message when it fails", async () => {
    serve({ [`GET /${what}s/1`]: new Failure(500, "The database is locked.") });
    open(what);
    expect(await screen.findByRole("alert")).toHaveTextContent("The database is locked.");
  });
});

describe("OrganizationPage", () => {
  const empty: OrganizationDetail = { ...org(1, "Ferrous Works"), contacts: [], deals: [] };
  const full: OrganizationDetail = {
    ...empty,
    website: "https://ferrous.example",
    industry: "Steel",
    notes: "Prefers email.",
    open_value: 3000,
    contacts: [{ ...contact(4, "Priya Raman", 1), job_title: "Buyer" }],
    deals: [
      deal(5, "Fleet tracking", { close_date: "2020-01-05" }),
      deal(6, "Patient portal", { stage: "won" }),
    ],
  };

  it("shows its details, contacts and deals", async () => {
    serve({ "GET /organizations/1": full });
    open("organization");
    expect(await screen.findByRole("heading", { name: "Ferrous Works" })).toBeInTheDocument();
    expect(screen.getByText("Steel")).toBeInTheDocument();
    expect(screen.getByText("Prefers email.")).toBeInTheDocument();
    expect(screen.getByText("$3,000 USD")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "ferrous.example" })).toHaveAttribute(
      "href",
      "https://ferrous.example",
    );
    expect(screen.getByRole("link", { name: "Priya Raman" })).toHaveAttribute(
      "href",
      "/contacts/4",
    );
    const items = screen.getAllByRole("listitem");
    const late = items.find((li) => within(li).queryByText("Fleet tracking"))!;
    const won = items.find((li) => within(li).queryByText("Patient portal"))!;
    expect(within(late).getByText("Late")).toBeInTheDocument();
    expect(within(won).queryByText("Late")).not.toBeInTheDocument();
  });

  it("says so when nothing is linked to it", async () => {
    serve({ "GET /organizations/1": empty });
    open("organization");
    expect(await screen.findByText("No contacts here yet.")).toBeInTheDocument();
    expect(screen.getByText("No deals here yet.")).toBeInTheDocument();
    expect(screen.queryByText("Notes")).not.toBeInTheDocument();
  });

  it("starts new contacts and deals with the organization filled in", async () => {
    const user = userEvent.setup();
    serve({ "GET /organizations/1": empty, "GET /organizations": [org(1, "Ferrous Works")] });
    open("organization");
    for (const what of ["contact", "deal"]) {
      await user.click(await screen.findByRole("button", { name: `New ${what}` }));
      const form = screen.getByRole("dialog", { name: `New ${what}` });
      await waitFor(() =>
        expect(within(form).getByRole("combobox", { name: /Organization/ })).toHaveTextContent(
          "Ferrous Works",
        ),
      );
      await user.click(within(form).getByRole("button", { name: "Cancel" }));
    }
  });

  it("opens its form with Edit", async () => {
    const user = userEvent.setup();
    serve({ "GET /organizations/1": full });
    open("organization");
    await user.click(await screen.findByRole("button", { name: "Edit" }));
    expect(screen.getByRole("dialog", { name: "Edit organization" })).toBeInTheDocument();
  });

  it("goes back to the list after a delete", async () => {
    const user = userEvent.setup();
    serve({
      "GET /organizations/1": full,
      "GET /organizations/1/delete-impact": { contacts: 1, deals: 0, activities: 0 },
      "DELETE /organizations/1": {},
    });
    open("organization");
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    expect(await screen.findByText("This also deletes 1 contact.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Delete organization" }));
    await waitFor(() => expect(address()).toBe("/organizations"));
  });
});

describe("ContactPage", () => {
  const empty: ContactDetail = {
    ...contact(1, "Priya Raman", null),
    organization: null,
    deals: [],
    timeline: [],
  };
  const full: ContactDetail = {
    ...contact(1, "Priya Raman", 2),
    job_title: "Buyer",
    email: "priya@example.com",
    phone: "555-0100",
    organization: org(2, "Ferrous Works"),
    deals: [
      deal(5, "Fleet tracking", { close_date: "2020-01-05" }),
      deal(6, "Patient portal", { stage: "won" }),
    ],
    timeline: [activity(8, "Sent the brochure", { deal_id: 5, deal_name: "Fleet tracking" })],
  };

  it("shows their details, deals and timeline", async () => {
    serve({ "GET /contacts/1": full });
    open("contact");
    expect(await screen.findByRole("heading", { name: "Priya Raman Lead" })).toBeInTheDocument();
    expect(screen.getByText("Buyer")).toBeInTheDocument();
    expect(screen.getByText("555-0100")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "priya@example.com" })).toHaveAttribute(
      "href",
      "mailto:priya@example.com",
    );
    expect(screen.getByRole("link", { name: "Ferrous Works" })).toHaveAttribute(
      "href",
      "/organizations/2",
    );
    expect(screen.getAllByText("Late")).toHaveLength(1);
    expect(screen.getByText("Sent the brochure")).toBeInTheDocument();
  });

  it("says so when nothing is linked to them", async () => {
    serve({ "GET /contacts/1": empty });
    open("contact");
    expect(await screen.findByText("No organization")).toBeInTheDocument();
    expect(screen.getByText("No deals here yet.")).toBeInTheDocument();
    expect(screen.getByText("Nothing has happened here yet.")).toBeInTheDocument();
  });

  it("logs an activity with the contact filled in, from either button", async () => {
    const user = userEvent.setup();
    serve({ "GET /contacts/1": empty, "GET /contacts": [contact(1, "Priya Raman", null)] });
    open("contact");
    await screen.findByText("No organization");
    for (const index of [0, 1]) {
      await user.click(screen.getAllByRole("button", { name: "Log activity" })[index]);
      const form = screen.getByRole("dialog", { name: "Log activity" });
      await waitFor(() =>
        expect(within(form).getByRole("combobox", { name: /Contact/ })).toHaveTextContent(
          "Priya Raman",
        ),
      );
      await user.click(within(form).getByRole("button", { name: "Cancel" }));
    }
  });

  it("opens its form with Edit, and goes back to the list after a delete", async () => {
    const user = userEvent.setup();
    serve({
      "GET /contacts/1": full,
      "GET /contacts/1/delete-impact": { blocking_deals: [], activities: 0 },
      "DELETE /contacts/1": {},
    });
    open("contact");
    await user.click(await screen.findByRole("button", { name: "Edit" }));
    expect(screen.getByRole("dialog", { name: "Edit contact" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(screen.getByRole("button", { name: "Delete" }));
    const confirm = screen.getByRole("button", { name: "Delete contact" });
    await waitFor(() => expect(confirm).toBeEnabled());
    await user.click(confirm);
    await waitFor(() => expect(address()).toBe("/contacts"));
  });
});

describe("DealPage", () => {
  const base: DealDetail = {
    ...deal(1, "Fleet tracking", { value: 2000, probability: 25, close_date: "2020-01-05" }),
    timeline: [],
  };

  it("shows its figures, links and that it's late", async () => {
    serve({ "GET /deals/1": { ...base, contact_id: 4, contact_name: "Priya Raman" } });
    open("deal");
    expect(await screen.findByRole("heading", { name: "Fleet tracking New" })).toBeInTheDocument();
    expect(screen.getByText("$2,000 USD")).toBeInTheDocument();
    expect(screen.getByText("25%")).toBeInTheDocument();
    expect(screen.getByText("$500 USD")).toBeInTheDocument();
    expect(screen.getByText("Expected close date")).toBeInTheDocument();
    expect(screen.getByText("Late")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Priya Raman" })).toHaveAttribute(
      "href",
      "/contacts/4",
    );
  });

  it.each([
    ["Too expensive", "Too expensive"],
    ["", "No reason given."],
  ])("shows why it was lost (%j)", async (lost_reason, text) => {
    serve({ "GET /deals/1": { ...base, stage: "lost", lost_reason } });
    open("deal");
    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(screen.getByText("Close date")).toBeInTheDocument();
    expect(screen.getByText("No main contact")).toBeInTheDocument();
    expect(screen.queryByText("Late")).not.toBeInTheDocument();
  });

  it("changes the stage in one click, and ignores the current one", async () => {
    const user = userEvent.setup();
    const server = serve({ "GET /deals/1": base, "POST /deals/1/move": base });
    open("deal");
    await user.click(await screen.findByRole("radio", { name: "New" }));
    expect(server.writes()).toEqual([]);
    server.replies["GET /deals/1"] = { ...base, stage: "won" };
    await user.click(screen.getByRole("radio", { name: "Won" }));
    expect(await screen.findByText("Moved to Won")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("radio", { name: "Won" })).toBeChecked());
    expect(server.writes()).toEqual([
      {
        method: "POST",
        path: "/deals/1/move",
        body: { stage: "won", index: 1_000_000, lost_reason: null },
      },
    ]);
  });

  it("asks for a reason before it moves to Lost", async () => {
    const user = userEvent.setup();
    const server = serve({ "GET /deals/1": base, "POST /deals/1/move": base });
    open("deal");
    await user.click(await screen.findByRole("radio", { name: "Lost" }));
    const dialog = screen.getByRole("dialog", { name: "Why was it lost?" });
    expect(server.writes()).toEqual([]);
    await user.type(within(dialog).getByRole("textbox"), "Chose a rival");
    await user.click(within(dialog).getByRole("button", { name: "Save reason" }));
    expect(await screen.findByText("Moved to Lost")).toBeInTheDocument();
    expect(server.writes()[0].body).toMatchObject({ stage: "lost", lost_reason: "Chose a rival" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("says so when the stage can't be changed", async () => {
    const user = userEvent.setup();
    serve({ "GET /deals/1": base, "POST /deals/1/move": new Failure(500, "Disk full.") });
    open("deal");
    await user.click(await screen.findByRole("radio", { name: "Won" }));
    expect(await screen.findByText("The stage wasn't changed. Disk full.")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "New" })).toBeChecked();
  });

  it("logs an activity with the deal filled in, from either button", async () => {
    const user = userEvent.setup();
    serve({ "GET /deals/1": base, "GET /deals": [base] });
    open("deal");
    await screen.findByText("No main contact");
    for (const index of [0, 1]) {
      await user.click(screen.getAllByRole("button", { name: "Log activity" })[index]);
      const form = screen.getByRole("dialog", { name: "Log activity" });
      await waitFor(() =>
        expect(within(form).getByRole("combobox", { name: /Deal/ })).toHaveTextContent(
          "Fleet tracking",
        ),
      );
      await user.click(within(form).getByRole("button", { name: "Cancel" }));
    }
  });

  it("opens its form with Edit, and goes back to the list after a delete", async () => {
    const user = userEvent.setup();
    serve({ "GET /deals/1": base, "DELETE /deals/1": {} });
    open("deal");
    await user.click(await screen.findByRole("button", { name: "Edit" }));
    expect(screen.getByRole("dialog", { name: "Edit deal" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(screen.getByRole("button", { name: "Delete" }));
    await user.click(screen.getByRole("button", { name: "Delete deal" }));
    await waitFor(() => expect(address()).toBe("/deals"));
  });
});
