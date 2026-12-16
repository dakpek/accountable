import { render, screen } from "@testing-library/react";
import { Funnel } from "./Funnel";

it("shows each stage's value, its share of the first stage and what carried on", () => {
  render(
    <Funnel
      steps={[
        { stage: "new", value: 200_000, count: 8 },
        { stage: "qualified", value: 150_000, count: 1 },
        { stage: "proposal", value: 0, count: 0 },
        { stage: "negotiation", value: 0, count: 0 },
      ]}
    />,
  );
  expect(screen.getByTestId("funnel-new")).toHaveTextContent("$200K USD100%");
  expect(screen.getByTestId("funnel-new")).toHaveAttribute("title", "8 deals");
  expect(screen.getByTestId("funnel-qualified")).toHaveTextContent("$150K USD75%");
  expect(screen.getByTestId("funnel-qualified")).toHaveAttribute("title", "1 deal");
  const carried = screen.getAllByText(/carried on/).map((el) => el.textContent);
  expect(carried).toEqual(["75% carried on", "0% carried on", "0% carried on"]);
});

it("keeps a small stage's bar wide enough for its figures", () => {
  render(
    <Funnel
      steps={[
        { stage: "new", value: 100_000, count: 5 },
        { stage: "qualified", value: 1_000, count: 1 },
      ]}
    />,
  );
  expect(screen.getByTestId("funnel-qualified")).toHaveStyle({ width: "48%" });
});

it.each([[[]], [[{ stage: "new" as const, value: 0, count: 0 }]]])(
  "says there are no deals yet",
  (steps) => {
    render(<Funnel steps={steps} />);
    expect(screen.getByText("No deals here yet.")).toBeInTheDocument();
    expect(screen.queryByTestId("funnel")).not.toBeInTheDocument();
  },
);
