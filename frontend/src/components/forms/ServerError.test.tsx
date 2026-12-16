import { render, screen } from "@testing-library/react";
import { ServerError } from "./ServerError";

it("shows nothing without an error", () => {
  render(<ServerError error={null} />);
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("has plain words for an error without a message", () => {
  render(<ServerError error="boom" />);
  expect(screen.getByRole("alert")).toHaveTextContent("Something went wrong. Try again.");
});
