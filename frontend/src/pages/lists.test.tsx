import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { contact, org } from "../test/render";
import { Contacts } from "./Contacts";
import { Deals } from "./Deals";
import { Organizations } from "./Organizations";
import { address, chooseFrom, deal, Failure, renderPage, serve } from "../test/app";

afterEach(() => vi.unstubAllGlobals());

async function names() {
  await screen.findByRole("table");
  return screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0].textContent);
}

function row(name: string) {
  return screen.getByRole("row", { name: new RegExp(name) });
}

describe.each([
  ["organizations", <Organizations key="o" />],
  ["contacts", <Contacts key="c" />],
  ["deals", <Deals key="d" />],
])("the %s page", (what, page) => {
  it("shows loading, then says the table is empty", async () => {
    serve({});
    renderPage(page);
    expect(screen.getByText("Loading...")).toBeInTheDocument();
    expect(await screen.findByText(`No ${what} here yet.`)).toBeInTheDocument();
  });

  it("shows the server's message when the list can't be loaded", async () => {
    serve({ [`GET /${what}`]: new Failure(500, "The database is locked.") });
    renderPage(page);
    expect(await screen.findByRole("alert")).toHaveTextContent("The database is locked.");
  });

  it("opens the New form from the header and from the empty table", async () => {
    const user = userEvent.setup();
    serve({});
    renderPage(page);
    await screen.findByText(`No ${what} here yet.`);
    const one = what.slice(0, -1);
    for (const index of [0, 1]) {
      await user.click(screen.getAllByRole("button", { name: `New ${one} +` })[index]);
      expect(screen.getByRole("dialog", { name: `New ${one}` })).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Cancel" }));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    }
  });
});

describe("Organizations", () => {
  const data = [
    { ...org(1, "Tidewater Freight"), website: "https://tidewater.example", open_value: 72000 },
    { ...org(2, "Ferrous Works"), website: "ferrous.example", industry: "Steel" },
    org(3, "Northgate"),
  ];

  it("lists them by name, with links to their websites", async () => {
    serve({ "GET /organizations": data });
    renderPage(<Organizations />);
    expect(await names()).toEqual(["Ferrous Works", "Northgate", "Tidewater Freight"]);
    expect(screen.getByRole("link", { name: "ferrous.example" })).toHaveAttribute(
      "href",
      "https://ferrous.example",
    );
    expect(within(row("Tidewater Freight")).getByText("$72,000 USD")).toBeInTheDocument();
    expect(within(row("Northgate")).queryByRole("link")).not.toBeInTheDocument();
  });

  it("opens the record from its row, but not from its website link", async () => {
    const user = userEvent.setup();
    serve({ "GET /organizations": data });
    renderPage(<Organizations />);
    await user.click(await screen.findByRole("link", { name: "ferrous.example" }));
    expect(address()).toBe("/");
    await user.click(screen.getByText("Steel"));
    expect(address()).toBe("/organizations/2");
  });

  it("edits from the row menu", async () => {
    const user = userEvent.setup();
    serve({ "GET /organizations": data });
    renderPage(<Organizations />);
    await chooseFrom(user, "Actions for Northgate", "Edit");
    const form = await screen.findByRole("dialog", { name: "Edit organization" });
    expect(within(form).getByDisplayValue("Northgate")).toBeInTheDocument();
  });

  it("deletes from the row menu and refreshes the table", async () => {
    const user = userEvent.setup();
    const server = serve({
      "GET /organizations": data,
      "GET /organizations/3/delete-impact": { contacts: 0, deals: 0, activities: 0 },
      "DELETE /organizations/3": {},
    });
    renderPage(<Organizations />);
    await chooseFrom(user, "Actions for Northgate", "Delete");
    expect(await screen.findByText("Nothing else is linked to it.")).toBeInTheDocument();
    server.replies["GET /organizations"] = data.slice(0, 2);
    await user.click(screen.getByRole("button", { name: "Delete organization" }));
    expect(await screen.findByText("Organization deleted")).toBeInTheDocument();
    expect(await screen.findByText("2 organizations")).toBeInTheDocument();
    expect(server.writes()).toEqual([{ method: "DELETE", path: "/organizations/3" }]);
  });
});

describe("Contacts", () => {
  const data = [
    { ...contact(1, "Priya Raman", 1), organization_name: "Ferrous Works" },
    { ...contact(2, "Alan Osei", null), status: "customer" as const, email: "alan@example.com" },
  ];

  it("lists them by name, with the linked organization", async () => {
    const user = userEvent.setup();
    serve({ "GET /contacts": data });
    renderPage(<Contacts />);
    expect(await names()).toEqual(["Alan Osei", "Priya Raman"]);
    expect(within(row("Alan Osei")).getByText("No organization")).toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "Ferrous Works" }));
    expect(address()).toBe("/organizations/1");
  });

  it("filters by status, with a count on each", async () => {
    const user = userEvent.setup();
    serve({ "GET /contacts": data });
    renderPage(<Contacts />);
    await names();
    await user.click(screen.getByRole("radio", { name: "Customer1" }));
    expect(await names()).toEqual(["Alan Osei"]);
    await user.click(screen.getByRole("radio", { name: "Qualified0" }));
    expect(screen.getByText("No qualified contacts here yet.")).toBeInTheDocument();
  });

  it("starts a new contact with the status being shown", async () => {
    const user = userEvent.setup();
    serve({ "GET /contacts": data });
    renderPage(<Contacts />);
    await names();
    await user.click(screen.getByRole("radio", { name: "Qualified0" }));
    for (const index of [0, 1]) {
      await user.click(screen.getAllByRole("button", { name: "New contact +" })[index]);
      const form = screen.getByRole("dialog", { name: "New contact" });
      expect(within(form).getByRole("radio", { name: "Qualified" })).toBeChecked();
      await user.click(within(form).getByRole("button", { name: "Cancel" }));
    }
  });

  it("opens a record from its row, and Edit and Delete from its menu", async () => {
    const user = userEvent.setup();
    serve({
      "GET /contacts": data,
      "GET /contacts/2/delete-impact": { blocking_deals: [], activities: 2 },
    });
    renderPage(<Contacts />);
    await chooseFrom(user, "Actions for Alan Osei", "Edit");
    const form = await screen.findByRole("dialog", { name: "Edit contact" });
    expect(within(form).getByDisplayValue("alan@example.com")).toBeInTheDocument();
    await user.click(within(form).getByRole("button", { name: "Cancel" }));
    await chooseFrom(user, "Actions for Alan Osei", "Delete");
    expect(await screen.findByRole("dialog", { name: "Delete Alan Osei?" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(screen.getByText("alan@example.com"));
    expect(address()).toBe("/contacts/2");
  });
});

describe("Deals", () => {
  const data = [
    deal(1, "Fleet tracking", { stage: "won", close_date: "2020-05-01", value: 500 }),
    deal(2, "Patient portal", {
      close_date: "2020-04-01",
      value: 2000,
      contact_id: 7,
      contact_name: "Priya Raman",
    }),
    deal(3, "Analytics rollout", { stage: "proposal", probability: 40 }),
  ];

  it("lists them by close date, and marks only open deals as late", async () => {
    serve({ "GET /deals": data });
    renderPage(<Deals />);
    expect(await names()).toEqual(["Patient portal", "Fleet tracking", "Analytics rollout"]);
    expect(within(row("Patient portal")).getByText("Late")).toBeInTheDocument();
    expect(screen.getAllByText("Late")).toHaveLength(1);
    expect(within(row("Analytics rollout")).getByText("$400 USD")).toBeInTheDocument();
  });

  it("sorts stages in pipeline order, not by letter", async () => {
    const user = userEvent.setup();
    serve({ "GET /deals": data });
    renderPage(<Deals />);
    await user.click(await screen.findByRole("button", { name: "Stage" }));
    expect(await names()).toEqual(["Patient portal", "Analytics rollout", "Fleet tracking"]);
  });

  it.each([
    ["Priya Raman", "/contacts/7"],
    ["Ferrous Works", "/organizations/1"],
  ])("goes to the linked record %s, not the deal", async (name, path) => {
    const user = userEvent.setup();
    serve({ "GET /deals": data });
    renderPage(<Deals />);
    await names();
    await user.click(within(row("Patient portal")).getByRole("link", { name }));
    expect(address()).toBe(path);
  });

  it("opens a record from its row, and Edit and Delete from its menu", async () => {
    const user = userEvent.setup();
    serve({ "GET /deals": data });
    renderPage(<Deals />);
    await chooseFrom(user, "Actions for Fleet tracking", "Edit");
    const form = await screen.findByRole("dialog", { name: "Edit deal" });
    expect(within(form).getByDisplayValue("Fleet tracking")).toBeInTheDocument();
    await user.click(within(form).getByRole("button", { name: "Cancel" }));
    await chooseFrom(user, "Actions for Fleet tracking", "Delete");
    expect(
      await screen.findByRole("dialog", { name: "Delete Fleet tracking?" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(screen.getByText("Analytics rollout"));
    expect(address()).toBe("/deals/3");
  });
});
