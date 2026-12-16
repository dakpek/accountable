/** For tests: jsdom has no layout, and Recharts draws nothing in a container without a size. */
export function stubChartSize() {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(900);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(330);
}
