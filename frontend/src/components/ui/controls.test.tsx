import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LateBadge, StageBadge, StatusBadge, TypeBadge } from "./Badge";
import { Button, IconButton } from "./Button";
import { DoneCheckbox } from "./CheckCircle";
import { EmptyState, LoadError, Loading } from "./EmptyState";
import { AffixInput, Field, Input } from "./Field";
import { Panel } from "./Panel";
import { SegmentedControl } from "./SegmentedControl";

it("names stages, statuses and activity types in words", () => {
  render(
    <>
      <StageBadge stage="negotiation" />
      <StatusBadge status="customer" />
      <TypeBadge type="stage_change" />
      <LateBadge />
    </>,
  );
  for (const label of ["Negotiation", "Customer", "Stage change", "Late"])
    expect(screen.getByText(label)).toBeInTheDocument();
});

it("doesn't submit the form around a button, unless asked to", async () => {
  const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
  render(
    <form onSubmit={onSubmit}>
      <Button size="small">Add</Button>
      <IconButton label="More" />
      <Button type="submit">Save</Button>
    </form>,
  );
  await userEvent.click(screen.getByRole("button", { name: "Add" }));
  await userEvent.click(screen.getByRole("button", { name: "More" }));
  expect(onSubmit).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(onSubmit).toHaveBeenCalledOnce();
});

it.each([true, false])("flips a follow-up that is done: %s", async (checked) => {
  const onChange = vi.fn();
  render(<DoneCheckbox checked={checked} onChange={onChange} label="Mark done" />);
  const box = screen.getByRole("checkbox", { name: "Mark done" });
  expect(box).toHaveAttribute("aria-checked", String(checked));
  await userEvent.click(box);
  expect(onChange).toHaveBeenCalledExactlyOnceWith(!checked);
});

it("shows an empty state with its action", () => {
  render(<EmptyState line="No deals yet." action={<Button>Add deal</Button>} small />);
  expect(screen.getByText("No deals yet.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Add deal" })).toBeInTheDocument();
});

it("says what is loading", () => {
  render(<Loading what="Loading deals" />);
  expect(screen.getByText("Loading deals...")).toBeInTheDocument();
});

it.each([
  [new Error("No such deal."), "No such deal."],
  ["boom", "Something went wrong."],
])("shows a failed load in plain words", (error, message) => {
  render(<LoadError error={error} />);
  expect(screen.getByRole("alert")).toHaveTextContent(message);
});

it("shows a field's error in place of its hint", () => {
  const field = (error?: string) => (
    <Field label="Email" htmlFor="email" hint="Optional" error={error}>
      <Input id="email" invalid={!!error} />
    </Field>
  );
  const { rerender } = render(field());
  expect(screen.getByText("Optional")).toBeInTheDocument();
  expect(screen.getByLabelText("Email")).toBeValid();
  rerender(field("Enter an email address"));
  expect(screen.queryByText("Optional")).not.toBeInTheDocument();
  expect(screen.getByLabelText("Email")).toBeInvalid();
  expect(screen.getByLabelText("Email")).toHaveAccessibleErrorMessage("Enter an email address");
});

it("puts the unit around an amount", () => {
  render(<AffixInput aria-label="Value" prefix="$" suffix="USD" defaultValue="500" />);
  expect(screen.getByRole("textbox", { name: "Value" })).toHaveValue("500");
  expect(screen.getByText("$")).toBeInTheDocument();
  expect(screen.getByText("USD")).toBeInTheDocument();
});

it("names a panel by its title, or by its own label", () => {
  render(
    <>
      <Panel title="Follow-ups" sub="Next 14 days" actions={<Button>Add</Button>} />
      <Panel title="Chart" aria-label="Revenue by month" />
      <Panel>Plain</Panel>
    </>,
  );
  expect(screen.getByRole("region", { name: "Follow-ups" })).toHaveTextContent("Next 14 days");
  expect(screen.getByRole("region", { name: "Revenue by month" })).toBeInTheDocument();
  expect(screen.getAllByRole("region")).toHaveLength(2);
});

it("always keeps one segment chosen", async () => {
  const onChange = vi.fn();
  render(
    <SegmentedControl
      label="Show"
      value="all"
      onChange={onChange}
      segments={[
        { value: "all", label: "All", count: 12 },
        { value: "late", label: "Late" },
      ]}
    />,
  );
  await userEvent.click(screen.getByRole("radio", { name: /All/ }));
  expect(onChange).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("radio", { name: "Late" }));
  expect(onChange).toHaveBeenCalledExactlyOnceWith("late");
  expect(screen.getByRole("radio", { name: /All/ })).toHaveTextContent("12");
});
