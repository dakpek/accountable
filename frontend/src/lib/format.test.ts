import {
  axisMoney,
  formatDate,
  formatDateTime,
  formatLongDate,
  formatShortDate,
  initials,
  money,
  moneyBare,
  moneyShort,
  percent,
  plural,
  relativeTime,
  signedPercent,
  websiteHref,
} from "./format";

describe("money", () => {
  it("shows whole dollars with the currency", () => {
    expect(money(48500)).toBe("$48,500 USD");
    expect(money(0)).toBe("$0 USD");
    expect(money(1284500)).toBe("$1,284,500 USD");
  });

  it("has a short form for the dashboard", () => {
    expect(moneyShort(1_200_000)).toBe("$1.2M USD");
    expect(moneyShort(2_840_000)).toBe("$2.84M USD");
    expect(moneyShort(950_000)).toBe("$950K USD");
    expect(moneyShort(96_400)).toBe("$96.4K USD");
    expect(moneyShort(918_000)).toBe("$918K USD");
    expect(moneyShort(999_499)).toBe("$999K USD");
    expect(moneyShort(999_500)).toBe("$1M USD");
    expect(moneyShort(999_999)).toBe("$1M USD");
    expect(moneyShort(500)).toBe("$500 USD");
    expect(moneyShort(0)).toBe("$0 USD");
  });

  it("has axis labels without the currency", () => {
    expect(axisMoney(250_000)).toBe("$250K");
    expect(axisMoney(40_000)).toBe("$40K");
    expect(axisMoney(0)).toBe("$0");
  });
});

describe("dates", () => {
  it("formats as 12 Dec 2026", () => {
    expect(formatDate("2026-12-12")).toBe("12 Dec 2026");
    expect(formatDate("2027-01-05")).toBe("5 Jan 2027");
  });

  it("drops the year in the current year", () => {
    const now = new Date(2026, 11, 15);
    expect(formatShortDate("2026-12-09", now)).toBe("9 Dec");
    expect(formatShortDate("2025-12-09", now)).toBe("9 Dec 2025");
  });
});

describe("percentages", () => {
  it("rounds to whole numbers", () => {
    expect(percent(75)).toBe("75%");
    expect(percent(33.4)).toBe("33%");
    expect(signedPercent(18)).toBe("+18%");
    expect(signedPercent(-4.2)).toBe("-4%");
    expect(signedPercent(0)).toBe("0%");
  });
});

describe("relative time", () => {
  const now = new Date(2026, 11, 15, 14, 0);
  it("reads like speech", () => {
    expect(relativeTime("2026-12-15T13:59:40", now)).toBe("just now");
    expect(relativeTime("2026-12-15T13:55:00", now)).toBe("5 minutes ago");
    expect(relativeTime("2026-12-15T13:00:00", now)).toBe("1 hour ago");
    expect(relativeTime("2026-12-15T10:00:00", now)).toBe("4 hours ago");
    expect(relativeTime("2026-12-14T22:00:00", now)).toBe("yesterday");
    expect(relativeTime("2026-12-12T09:00:00", now)).toBe("12 Dec");
    expect(relativeTime("2025-11-02T09:00:00", now)).toBe("2 Nov 2025");
  });
});

describe("words", () => {
  it("handles one and none", () => {
    expect(plural(3, "deal")).toBe("3 deals");
    expect(plural(1, "deal")).toBe("1 deal");
    expect(plural(0, "deal")).toBe("no deals");
    expect(plural(2, "activity", "activities")).toBe("2 activities");
  });

  it("makes initials", () => {
    expect(initials("Priya Raman")).toBe("PR");
    expect(initials("Cher")).toBe("C");
    expect(initials("Mary Jo Kent")).toBe("MK");
    expect(initials(null)).toBe("");
  });
});

describe("websiteHref", () => {
  it("adds https:// unless the address already has http:// or https://", () => {
    expect(websiteHref("https://example.com")).toBe("https://example.com");
    expect(websiteHref("HTTP://example.com")).toBe("HTTP://example.com");
    expect(websiteHref("example.com")).toBe("https://example.com");
    expect(websiteHref("httpie.io")).toBe("https://httpie.io");
  });
});

describe("other forms", () => {
  it("writes money without the currency, and negative amounts", () => {
    expect(moneyBare(48_500)).toBe("$48,500");
    expect(moneyShort(-96_400)).toBe("-$96.4K USD");
    expect(moneyShort(12_340_000)).toBe("$12.3M USD");
  });

  it("writes long dates and times", () => {
    expect(formatLongDate(new Date(2026, 11, 14))).toBe("Monday 14 December 2026");
    expect(formatDateTime("2026-12-12T14:30:00")).toBe("12 Dec 2026, 14:30");
  });

  it("handles one minute ago and dates still to come", () => {
    const now = new Date(2026, 11, 15, 14, 0);
    expect(relativeTime("2026-12-15T13:59:00", now)).toBe("1 minute ago");
    expect(relativeTime("2026-12-18T09:00:00", now)).toBe("18 Dec");
  });
});
