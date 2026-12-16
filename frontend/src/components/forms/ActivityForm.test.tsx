import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Activity, Deal } from "../../lib/types";
import { contact, renderWith } from "../../test/render";
import { ActivityForm } from "./ActivityForm";
import { stubServer } from "../../test/server";

const contacts = [contact(10, "Priya Raman", 1), contact(11, "Marcus Ohene", 1)];
const deal: Deal = {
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
const activity: Activity = {
  id: 7,
  type: "call",
  contact_id: 10,
  contact_name: "Priya Raman",
  deal_id: null,
  deal_name: null,
  description: "Asked about pricing",
  occurred_at: "2026-12-14T09:30:45",
  follow_up_date: "2026-12-20",
  done: true,
  from_stage: null,
  to_stage: null,
};

function setup(props: Partial<Parameters<typeof ActivityForm>[0]> = {}) {
  const server = stubServer();
  const onClose = vi.fn();
  renderWith(<ActivityForm onClose={onClose} {...props} />, { contacts, deals: [deal] });
  const user = userEvent.setup();
  const save = () => user.click(screen.getByRole("button", { name: "Save" }));
  return { server, onClose, user, save };
}

afterEach(() => vi.unstubAllGlobals());

it("starts on the description, not the type, and logs a note on a contact and a deal", async () => {
  const { server, onClose, user, save } = setup();
  expect(screen.getByLabelText(/Description/)).toHaveFocus();
  expect(screen.getByRole("radio", { name: "Note" })).toBeChecked();

  await user.keyboard("Sent the proposal");
  await user.click(screen.getByRole("combobox", { name: "Contact" }));
  await user.click(screen.getByRole("option", { name: "Marcus Ohene" }));
  await user.click(screen.getByRole("combobox", { name: "Deal" }));
  await user.click(screen.getByRole("option", { name: /Risk reports/ }));
  await save();

  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  expect(server.saves()).toHaveLength(1);
  expect(server.saves()[0]).toMatchObject({
    url: "/api/activities",
    method: "POST",
    body: {
      type: "note",
      contact_id: 11,
      deal_id: 5,
      description: "Sent the proposal",
      follow_up_date: null,
      done: false,
    },
  });
  // The seconds are kept, though the field shows minutes.
  expect(server.saves()[0].body.occurred_at).toMatch(/T\d\d:\d\d:\d\d$/);
});

it("starts from the given type, contact and deal", () => {
  setup({ defaults: { type: "email", contact_id: 10, deal_id: 5 } });
  expect(screen.getByRole("radio", { name: "Email" })).toBeChecked();
  expect(screen.getByRole("combobox", { name: "Contact" })).toHaveTextContent("Priya Raman");
  expect(screen.getByRole("combobox", { name: "Deal" })).toHaveTextContent("Risk reports");
});

it("keeps the seconds of a time that isn't changed", async () => {
  const { server, onClose, user, save } = setup({ activity });
  expect(screen.getByLabelText(/When it happened/)).toHaveValue("2026-12-14T09:30");
  await user.click(screen.getByRole("radio", { name: "Email" }));
  await save();
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  expect(server.saves()[0]).toMatchObject({
    url: "/api/activities/7",
    method: "PUT",
    body: {
      type: "email",
      occurred_at: "2026-12-14T09:30:45",
      follow_up_date: "2026-12-20",
      done: true,
    },
  });
});

it("sends a new time as typed", async () => {
  const { server, onClose, save } = setup({ activity });
  fireEvent.change(screen.getByLabelText(/When it happened/), {
    target: { value: "2026-12-13T16:05" },
  });
  await save();
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  expect(server.saves()[0].body.occurred_at).toBe("2026-12-13T16:05");
});

it("offers Follow-up done only with a follow-up date, and clears it with the date", async () => {
  const { server, onClose, save } = setup({ activity });
  const date = screen.getByLabelText("Follow-up date");
  expect(screen.getByLabelText("Follow-up done")).toBeChecked();

  fireEvent.change(date, { target: { value: "" } });
  expect(screen.queryByLabelText("Follow-up done")).not.toBeInTheDocument();
  fireEvent.change(date, { target: { value: "2026-12-22" } });
  expect(screen.getByLabelText("Follow-up done")).not.toBeChecked();
  fireEvent.change(date, { target: { value: "" } });
  await save();

  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  expect(server.saves()[0].body).toMatchObject({ follow_up_date: null, done: false });
});

it("needs a description and a contact or a deal", async () => {
  const { server, save } = setup();
  await save();
  expect(await screen.findByText("Enter a description")).toBeInTheDocument();
  expect(screen.getByLabelText(/Description/)).toBeInvalid();
  expect(server.saves()).toEqual([]);
});

it("asks for a contact or a deal once the rest is filled in", async () => {
  const { server, user, save } = setup();
  await user.type(screen.getByLabelText(/Description/), "Left a message");
  await save();
  expect(await screen.findByText("Choose a contact or a deal")).toBeInTheDocument();
  expect(server.saves()).toEqual([]);
});
