import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConfirmDialog, Dialog } from "./Dialog";

const noop = () => {};

it("starts on its first field, and describes itself", () => {
  render(
    <Dialog open onOpenChange={noop} title="Rename" description="Pick a new name." wide>
      <input aria-label="Name" />
    </Dialog>,
  );
  expect(screen.getByRole("textbox", { name: "Name" })).toHaveFocus();
  expect(screen.getByRole("dialog", { name: "Rename" })).toHaveAccessibleDescription(
    "Pick a new name.",
  );
});

it("starts where it's told to", () => {
  render(
    <Dialog open onOpenChange={noop} title="Rename" initialFocusId="second">
      <input aria-label="First" />
      <input id="second" aria-label="Second" />
    </Dialog>,
  );
  expect(screen.getByRole("textbox", { name: "Second" })).toHaveFocus();
});

it("closes on Escape", async () => {
  const onOpenChange = vi.fn();
  render(<Dialog open onOpenChange={onOpenChange} title="Rename" />);
  await userEvent.keyboard("{Escape}");
  expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
});

it("starts a delete on Cancel, and confirms only on the confirm button", async () => {
  const onConfirm = vi.fn();
  const onOpenChange = vi.fn();
  render(
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title="Delete Harbor Retail?"
      confirmLabel="Delete"
      onConfirm={onConfirm}
    />,
  );
  expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
  await userEvent.click(screen.getByRole("button", { name: "Delete" }));
  expect(onConfirm).toHaveBeenCalledOnce();
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
});

it("can't be confirmed twice while it deletes", () => {
  render(<ConfirmDialog open onOpenChange={noop} title="Delete?" confirmLabel="Delete" busy />);
  expect(screen.getByRole("button", { name: "Deleting..." })).toBeDisabled();
});

it("has nothing to confirm when blocked", () => {
  render(<ConfirmDialog open onOpenChange={noop} title="No" confirmLabel="Delete" blocked />);
  expect(screen.queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();
  expect(screen.getAllByRole("button", { name: "Close" })).toHaveLength(2);
});
