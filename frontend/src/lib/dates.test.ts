import {
  isComingUp,
  isDueToday,
  isLate,
  isOverdue,
  parseLocalDate,
  parseLocalDateTime,
  toLocalInput,
  toLocalSeconds,
  todayIso,
} from "./dates";

const today = "2026-12-15";

describe("late deals", () => {
  it("is open and before today", () => {
    expect(isLate({ stage: "proposal", close_date: "2026-12-14" }, today)).toBe(true);
    expect(isLate({ stage: "new", close_date: "2026-01-01" }, today)).toBe(true);
  });
  it("is not late on the day itself or after", () => {
    expect(isLate({ stage: "proposal", close_date: "2026-12-15" }, today)).toBe(false);
    expect(isLate({ stage: "proposal", close_date: "2027-01-01" }, today)).toBe(false);
  });
  it("is never late when Won or Lost", () => {
    expect(isLate({ stage: "won", close_date: "2026-01-01" }, today)).toBe(false);
    expect(isLate({ stage: "lost", close_date: "2026-01-01" }, today)).toBe(false);
  });
});

describe("follow-ups", () => {
  const f = (follow_up_date: string | null, done = false) => ({ follow_up_date, done });
  it("overdue", () => {
    expect(isOverdue(f("2026-12-14"), today)).toBe(true);
    expect(isOverdue(f("2026-12-15"), today)).toBe(false);
    expect(isOverdue(f("2026-12-01", true), today)).toBe(false);
    expect(isOverdue(f(null), today)).toBe(false);
  });
  it("due today", () => {
    expect(isDueToday(f("2026-12-15"), today)).toBe(true);
    expect(isDueToday(f("2026-12-15", true), today)).toBe(false);
  });
  it("next 14 days, across the year end", () => {
    expect(isComingUp(f("2026-12-16"), today)).toBe(true);
    expect(isComingUp(f("2026-12-29"), today)).toBe(true);
    expect(isComingUp(f("2026-12-30"), today)).toBe(false);
    expect(isComingUp(f("2026-12-15"), today)).toBe(false);
    expect(isComingUp(f("2027-01-04"), "2026-12-25")).toBe(true);
  });
});

describe("local dates", () => {
  it("uses the computer's local date, not UTC", () => {
    const lateEvening = new Date(2026, 11, 15, 23, 30);
    expect(todayIso(lateEvening)).toBe("2026-12-15");
    const earlyMorning = new Date(2026, 11, 16, 0, 15);
    expect(todayIso(earlyMorning)).toBe("2026-12-16");
  });
  it("parses ISO dates as local midnight", () => {
    const d = parseLocalDate("2026-12-15");
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 11, 15, 0]);
  });
});

describe("local times", () => {
  it("reads a time as local, with or without seconds or a zone", () => {
    expect(parseLocalDateTime("2026-12-15T09:30:45.5")).toEqual(new Date(2026, 11, 15, 9, 30, 45));
    expect(parseLocalDateTime("2026-12-15T09:30Z")).toEqual(new Date(2026, 11, 15, 9, 30));
    expect(parseLocalDateTime("2026-12-15")).toEqual(new Date(2026, 11, 15));
  });
  it("writes times for the form and for the server", () => {
    const d = new Date(2026, 11, 15, 9, 5, 7);
    expect(toLocalInput(d)).toBe("2026-12-15T09:05");
    expect(toLocalSeconds(d)).toBe("2026-12-15T09:05:07");
  });
});
