import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Combobox } from "./Combobox";

const options = [
  { value: 1, label: "Kestrel Capital", hint: "Finance" },
  { value: 2, label: "Ferrous Works" },
];

function setup(props: Partial<Parameters<typeof Combobox>[0]> = {}) {
  const onChange = vi.fn();
  render(
    <Combobox
      id="org"
      value={null}
      options={options}
      onChange={onChange}
      placeholder="Choose one"
      {...props}
    />,
  );
  return { onChange, user: userEvent.setup(), trigger: screen.getByRole("combobox") };
}

it("opens on the search box, and points to the popover it controls", async () => {
  const { user, trigger } = setup();
  expect(trigger).toHaveTextContent("Choose one");
  expect(trigger).not.toHaveAttribute("aria-controls");
  await user.click(trigger);
  expect(screen.getByPlaceholderText("Search")).toHaveFocus();
  expect(trigger).toHaveAttribute("aria-expanded", "true");
  expect(trigger).toHaveAttribute("aria-controls", screen.getByRole("dialog").id);
});

it("filters as you type, and chooses with Enter", async () => {
  const { user, trigger, onChange } = setup();
  await user.click(trigger);
  await user.keyboard("ferr");
  expect(screen.getAllByRole("option")).toHaveLength(1);
  await user.keyboard("{Enter}");
  expect(onChange).toHaveBeenCalledExactlyOnceWith(2);
  expect(screen.queryByRole("option")).not.toBeInTheDocument();
});

it("says so when nothing matches", async () => {
  const { user, trigger } = setup();
  await user.click(trigger);
  await user.keyboard("zzz");
  expect(screen.getByText("Nothing matches.")).toBeInTheDocument();
});

it("clears the value with the empty choice", async () => {
  const { user, trigger, onChange } = setup({ value: 1, allowClear: true, clearLabel: "No one" });
  expect(trigger).toHaveTextContent("Kestrel Capital");
  await user.click(trigger);
  await user.click(screen.getByRole("option", { name: "No one" }));
  expect(onChange).toHaveBeenCalledExactlyOnceWith(null);
});
