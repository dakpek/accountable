import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { DataTable, type TableColumn } from "./DataTable";

interface Row {
  id: number;
  name: string;
  organization: string | null;
  value: number;
}

const rows: Row[] = [
  { id: 1, name: "Fleet tracking", organization: "Tidewater Freight", value: 72000 },
  { id: 2, name: "analytics rollout", organization: "Northgate Logistics", value: 64000 },
  { id: 3, name: "Patient portal", organization: null, value: 58500 },
];

const columns: TableColumn<Row>[] = [
  { id: "name", header: "Name", value: (r) => r.name },
  { id: "organization", header: "Organization", value: (r) => r.organization },
  { id: "value", header: "Value", value: (r) => r.value, align: "right", searchable: false },
];

function setup(data: Row[] = rows) {
  const actions = { onNew: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn() };
  render(
    <MemoryRouter>
      <DataTable
        rows={data}
        columns={columns}
        initialSort={{ id: "name" }}
        noun={{ one: "deal", many: "deals" }}
        rowHref={(r) => `/deals/${r.id}`}
        emptyLine="No deals here yet."
        searchLabel="Search deals"
        {...actions}
      />
    </MemoryRouter>,
  );
  return actions;
}

function names() {
  return screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0].textContent);
}

it("sorts by name by default, ignoring case", () => {
  setup();
  expect(names()).toEqual(["analytics rollout", "Fleet tracking", "Patient portal"]);
  expect(screen.getByRole("columnheader", { name: /Name/ })).toHaveAttribute(
    "aria-sort",
    "ascending",
  );
});

it("sorts by a column and reverses on a second click, with an arrow", async () => {
  setup();
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Value" }));
  expect(names()).toEqual(["Patient portal", "analytics rollout", "Fleet tracking"]);
  expect(screen.getByLabelText("sorted ascending")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: /Value/ }));
  expect(names()).toEqual(["Fleet tracking", "analytics rollout", "Patient portal"]);
  expect(screen.getByLabelText("sorted descending")).toBeInTheDocument();
});

it("puts empty linked names last", async () => {
  setup();
  await userEvent.setup().click(screen.getByRole("button", { name: "Organization" }));
  expect(names()).toEqual(["analytics rollout", "Fleet tracking", "Patient portal"]);
});

it("searches as you type, ignoring case and matching linked names", async () => {
  setup();
  const user = userEvent.setup();
  const box = screen.getByRole("searchbox", { name: "Search deals" });
  await user.type(box, "FLEET");
  expect(names()).toEqual(["Fleet tracking"]);
  await user.clear(box);
  await user.type(box, "northgate");
  expect(names()).toEqual(["analytics rollout"]);
  expect(screen.getByText("1 of 3 deals")).toBeInTheDocument();
});

it("says so when a search finds nothing, and offers New", async () => {
  const actions = setup();
  const user = userEvent.setup();
  await user.type(screen.getByRole("searchbox"), "zebra");
  expect(screen.getByText('No deals match "zebra".')).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "New deal +" }));
  expect(actions.onNew).toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: "Clear search" }));
  expect(names()).toHaveLength(3);
});

it("says so when the table is empty", () => {
  setup([]);
  expect(screen.getByText("No deals here yet.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "New deal +" })).toBeInTheDocument();
});

it("has Edit and Delete in each row's menu", async () => {
  const actions = setup();
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Actions for Fleet tracking" }));
  await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
  expect(actions.onDelete).toHaveBeenCalledWith(rows[0]);
});
