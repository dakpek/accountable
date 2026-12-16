import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import type { Dashboard } from "../../lib/types";
import { PipelineBar } from "./PipelineBar";

const stages: Dashboard["pipeline"] = [
  { stage: "new", count: 1, value: 50_000, expected_revenue: 5_000 },
  { stage: "qualified", count: 0, value: 0, expected_revenue: 0 },
  { stage: "proposal", count: 3, value: 120_000, expected_revenue: 48_000 },
];

function renderBar(data: Dashboard["pipeline"]) {
  return render(
    <MemoryRouter>
      <Routes>
        <Route path="/" element={<PipelineBar stages={data} />} />
        <Route path="/pipeline" element={<p>The pipeline page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

it("shows only the stages that hold value, sized by it", () => {
  renderBar(stages);
  const segments = [...screen.getByTestId("pipeline-bar").children] as HTMLElement[];
  expect(segments.map((el) => [el.dataset.stage, el.style.flexGrow])).toEqual([
    ["new", "50000"],
    ["proposal", "120000"],
  ]);
  expect(screen.getByText("$50K USD")).toBeInTheDocument();
  expect(screen.getByText("$120K USD")).toBeInTheDocument();
  expect(screen.queryByText("Qualified")).not.toBeInTheDocument();
});

it.each([
  [0, "New, 1 deal", "$50,000 USD", "Expected $5,000 USD"],
  [1, "Proposal, 3 deals", "$120,000 USD", "Expected $48,000 USD"],
])("explains segment %i on hover", async (index, heading, value, expected) => {
  renderBar(stages);
  await userEvent.setup().hover(screen.getByTestId("pipeline-bar").children[index]);
  const tip = await screen.findByRole("tooltip");
  expect(tip).toHaveTextContent(heading);
  expect(tip).toHaveTextContent(value);
  expect(tip).toHaveTextContent(expected);
});

it("has an empty bar when nothing is open, and still opens the pipeline", async () => {
  renderBar([]);
  expect(screen.queryByTestId("pipeline-bar")).not.toBeInTheDocument();
  await userEvent.setup().click(screen.getByRole("button", { name: /Open the pipeline/ }));
  expect(screen.getByText("The pipeline page")).toBeInTheDocument();
});
