import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { todayIso } from "../../lib/dates";
import type { Deal } from "../../lib/types";
import { contact, org, renderWith } from "../../test/render";
import { DealForm } from "./DealForm";

const organizations = [org(1, "Kestrel Capital"), org(2, "Ferrous Works"), org(3, "Harbor Retail")];
const contacts = [
  contact(10, "Priya Raman", 1),
  contact(11, "Marcus Ohene", 1),
  contact(20, "Dana Whitfield", 2),
  contact(30, "Free Lancer", null),
];

const existing: Deal = {
  id: 5,
  name: "Risk reports",
  organization_id: 1,
  organization_name: "Kestrel Capital",
  contact_id: 10,
  contact_name: "Priya Raman",
  stage: "proposal",
  value: 47000,
  probability: 40,
  close_date: "2027-02-19",
  lost_reason: "",
  position: 0,
};

function setup(props: Partial<Parameters<typeof DealForm>[0]> = {}) {
  // Saves echo the body back; the refetches that follow get empty lists.
  const fetchMock = vi.fn(
    async (_url: string, init?: RequestInit) =>
      new Response(init?.method && init.method !== "GET" ? (init.body as string) : "[]", {
        status: 200,
      }),
  );
  vi.stubGlobal("fetch", fetchMock);
  renderWith(<DealForm onClose={() => {}} {...props} />, { organizations, contacts });
  return { user: userEvent.setup(), fetchMock };
}

function sentBody(fetchMock: ReturnType<typeof vi.fn>) {
  const call = fetchMock.mock.calls.find(([url]) => String(url).startsWith("/api/deals"));
  return JSON.parse(String(call![1]!.body));
}

afterEach(() => vi.unstubAllGlobals());

it("offers only contacts at the chosen organization", async () => {
  const { user } = setup({ deal: existing });
  await user.click(screen.getByRole("combobox", { name: "Main contact" }));
  const list = screen.getByRole("listbox");
  const options = within(list)
    .getAllByRole("option")
    .map((o) => o.textContent?.trim());
  expect(options).toEqual(["No main contact", "Priya Raman", "Marcus Ohene"]);
});

it("needs an organization before a contact can be chosen", () => {
  setup();
  expect(screen.getByRole("combobox", { name: "Main contact" })).toBeDisabled();
  expect(screen.getByText("Choose the organization first")).toBeInTheDocument();
});

it("warns and clears the contact when the organization changes", async () => {
  const { user, fetchMock } = setup({ deal: existing });
  await user.click(screen.getByRole("combobox", { name: /Organization/ }));
  await user.click(screen.getByRole("option", { name: "Ferrous Works" }));
  expect(screen.getByRole("status")).toHaveTextContent("Priya Raman doesn't work at Ferrous Works");
  expect(screen.getByRole("combobox", { name: "Main contact" })).toHaveTextContent(
    "No main contact",
  );
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(fetchMock).toHaveBeenCalled());
  expect(sentBody(fetchMock)).toMatchObject({ organization_id: 2, contact_id: null });
});

it("brings the contact back with their organization, and warns until then", async () => {
  const { user, fetchMock } = setup({ deal: existing });
  const choose = async (name: string) => {
    await user.click(screen.getByRole("combobox", { name: /Organization/ }));
    await user.click(screen.getByRole("option", { name }));
  };
  await choose("Ferrous Works");
  await choose("Harbor Retail");
  expect(screen.getByRole("status")).toHaveTextContent("Priya Raman doesn't work at Harbor Retail");
  await choose("Kestrel Capital");
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
  expect(screen.getByRole("combobox", { name: "Main contact" })).toHaveTextContent("Priya Raman");
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(fetchMock).toHaveBeenCalled());
  expect(sentBody(fetchMock)).toMatchObject({ organization_id: 1, contact_id: 10 });
});

it("shows the lost reason only for Lost", async () => {
  const { user } = setup({ deal: existing });
  expect(screen.queryByLabelText("Lost reason")).not.toBeInTheDocument();
  await user.selectOptions(screen.getByLabelText(/Stage/), "lost");
  expect(screen.getByLabelText("Lost reason")).toBeInTheDocument();
  await user.selectOptions(screen.getByLabelText(/Stage/), "won");
  expect(screen.queryByLabelText("Lost reason")).not.toBeInTheDocument();
});

it("lets the probability follow the stage until it is typed", async () => {
  const { user, fetchMock } = setup({ deal: existing });
  const probability = screen.getByLabelText("Probability of close");
  await user.selectOptions(screen.getByLabelText(/Stage/), "negotiation");
  expect(probability).toHaveValue("60");
  await user.clear(probability);
  await user.type(probability, "75");
  await user.selectOptions(screen.getByLabelText(/Stage/), "qualified");
  expect(probability).toHaveValue("75");
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(fetchMock).toHaveBeenCalled());
  expect(sentBody(fetchMock)).toMatchObject({
    stage: "qualified",
    probability: 75,
    probability_edited: true,
  });
});

it("starts a new deal at the column's stage with its probability", () => {
  setup({ defaults: { stage: "proposal", organization_id: 1 } });
  expect(screen.getByLabelText(/Stage/)).toHaveValue("proposal");
  expect(screen.getByLabelText("Probability of close")).toHaveValue("40");
});

it("shows plain errors under the fields", async () => {
  const { user } = setup();
  await user.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByText("Enter a name")).toBeInTheDocument();
  expect(screen.getAllByRole("alert").map((a) => a.textContent)).toContain(
    "Choose an organization",
  );
  expect(screen.getByText("Enter a value in whole dollars, 0 or more")).toBeInTheDocument();
});

it("closes a new Won deal today, and goes back to the expected date when reopened", async () => {
  const { user } = setup();
  const expected = (screen.getByLabelText(/close date/i) as HTMLInputElement).value;
  await user.selectOptions(screen.getByLabelText(/Stage/), "won");
  expect(screen.getByLabelText(/close date/i)).toHaveValue(todayIso());
  await user.selectOptions(screen.getByLabelText(/Stage/), "new");
  expect(screen.getByLabelText(/close date/i)).toHaveValue(expected);
});

it("keeps a close date typed before the stage changes", async () => {
  const { user, fetchMock } = setup({ deal: existing });
  fireEvent.change(screen.getByLabelText(/close date/i), { target: { value: "2026-12-01" } });
  await user.selectOptions(screen.getByLabelText(/Stage/), "won");
  expect(screen.getByLabelText(/close date/i)).toHaveValue("2026-12-01");
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(fetchMock).toHaveBeenCalled());
  expect(sentBody(fetchMock)).toMatchObject({ close_date: "2026-12-01", close_date_edited: true });
});

it("restores a probability set by hand when the stage is changed back", async () => {
  const { user } = setup({ deal: { ...existing, probability: 77 } });
  await user.selectOptions(screen.getByLabelText(/Stage/), "won");
  await user.selectOptions(screen.getByLabelText(/Stage/), "proposal");
  expect(screen.getByLabelText("Probability of close")).toHaveValue("77");
});

it("starts on the name, without selecting it", () => {
  setup({ deal: existing });
  const name = screen.getByLabelText<HTMLInputElement>(/Name/);
  expect(name).toHaveFocus();
  expect(name.selectionStart).toBe(name.selectionEnd);
});

it("drops the cleared-contact warning once another contact is chosen", async () => {
  const { user, fetchMock } = setup({ deal: existing });
  await user.click(screen.getByRole("combobox", { name: /Organization/ }));
  await user.click(screen.getByRole("option", { name: "Ferrous Works" }));
  await user.click(screen.getByRole("combobox", { name: "Main contact" }));
  await user.click(screen.getByRole("option", { name: "Dana Whitfield" }));
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(fetchMock).toHaveBeenCalled());
  expect(sentBody(fetchMock)).toMatchObject({ organization_id: 2, contact_id: 20 });
});
