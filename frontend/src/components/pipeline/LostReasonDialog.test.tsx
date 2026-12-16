import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LostReasonDialog } from "./LostReasonDialog";

function setup() {
  const onDone = vi.fn();
  render(<LostReasonDialog dealName="Audit" onDone={onDone} />);
  return { user: userEvent.setup(), onDone };
}

it("names the deal and gives no reason when the field is blank", async () => {
  const { user, onDone } = setup();
  expect(screen.getByText(/^Audit is now Lost\./)).toBeInTheDocument();
  await user.type(screen.getByLabelText("Lost reason"), "   ");
  await user.click(screen.getByRole("button", { name: "Save reason" }));
  expect(onDone).toHaveBeenCalledExactlyOnceWith(null);
});

it("gives the trimmed reason when the form is submitted", async () => {
  const { user, onDone } = setup();
  const field = screen.getByLabelText<HTMLTextAreaElement>("Lost reason");
  await user.type(field, " Budget cut ");
  fireEvent.submit(field.form!);
  expect(onDone).toHaveBeenCalledExactlyOnceWith("Budget cut");
});

it("gives no reason when it's closed with Escape", async () => {
  const { user, onDone } = setup();
  await user.keyboard("{Escape}");
  expect(onDone).toHaveBeenCalledExactlyOnceWith(null);
});
