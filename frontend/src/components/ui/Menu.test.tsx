import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RowMenu } from "./Menu";

it("runs the chosen action without triggering the row it sits on", async () => {
  const onRow = vi.fn();
  const onEdit = vi.fn();
  const onDelete = vi.fn();
  const user = userEvent.setup();
  render(
    <div role="button" tabIndex={0} onClick={onRow} onKeyDown={onRow}>
      <RowMenu
        items={[
          { label: "Edit", onSelect: onEdit },
          { label: "Delete", onSelect: onDelete, danger: true },
        ]}
      />
    </div>,
  );
  await user.click(screen.getByRole("button", { name: "Actions" }));
  await user.click(screen.getByRole("menuitem", { name: "Delete" }));
  expect(onDelete).toHaveBeenCalledOnce();

  screen.getByRole("button", { name: "Actions" }).focus();
  await user.keyboard("{Enter}");
  expect(screen.getByRole("menuitem", { name: "Edit" })).toBeInTheDocument();
  expect(onEdit).not.toHaveBeenCalled();
  expect(onRow).not.toHaveBeenCalled();
});
