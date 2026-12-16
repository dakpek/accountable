import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { keys } from "../api/keys";
import { ActionsProvider } from "../components/Actions";
import { deal } from "../test/board";
import { renderWith } from "../test/render";
import { Pipeline } from "./Pipeline";

function setup(deals = [deal(1, "Audit", "new", 0), deal(2, "Backup", "won", 0)]) {
  return renderWith(
    <ActionsProvider>
      <Pipeline />
    </ActionsProvider>,
    { deals },
  );
}

afterEach(() => vi.unstubAllGlobals());

it("totals the open deals only", () => {
  setup();
  expect(screen.getByText(/^1 open deal\./)).toBeInTheDocument();
  expect(screen.getByTestId("open-value")).toHaveTextContent("$1,000");
  expect(screen.getByTestId("expected-revenue")).toHaveTextContent("$500");
});

it("shows six empty columns when there are no deals", () => {
  setup([]);
  expect(screen.getByText(/^No open deals\./)).toBeInTheDocument();
  expect(screen.getAllByText("No deals here yet.")).toHaveLength(6);
});

it("opens the new deal form", async () => {
  setup();
  await userEvent.click(screen.getByRole("button", { name: "New deal" }));
  expect(within(screen.getByRole("dialog")).getByLabelText(/^Stage/)).toHaveValue("new");
});

it("shows Loading while the deals are fetched, then says why they couldn't be", async () => {
  let refuse = () => {};
  vi.stubGlobal(
    "fetch",
    vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          refuse = () =>
            resolve(new Response('{"detail":"The database is busy."}', { status: 500 }));
        }),
    ),
  );
  const { client } = setup();
  void client.resetQueries({ queryKey: keys.deals });
  expect(await screen.findByText(/^Loading/)).toBeInTheDocument();
  expect(screen.queryByTestId("board")).not.toBeInTheDocument();
  refuse();
  expect(await screen.findByText(/The database is busy\./)).toBeInTheDocument();
});
