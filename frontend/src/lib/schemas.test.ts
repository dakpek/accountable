import { activitySchema, contactSchema, dealSchema, organizationSchema } from "./schemas";

function errors(result: {
  success: boolean;
  error?: { issues: { path: PropertyKey[]; message: string }[] };
}) {
  if (result.success) return {};
  return Object.fromEntries(result.error!.issues.map((i) => [String(i.path[0]), i.message]));
}

describe("organization form", () => {
  it("needs a name", () => {
    expect(
      errors(organizationSchema.safeParse({ name: "  ", website: "", industry: "", notes: "" })),
    ).toEqual({
      name: "Enter a name",
    });
    expect(
      organizationSchema.safeParse({ name: "Kestrel", website: "", industry: "", notes: "" })
        .success,
    ).toBe(true);
  });
});

describe("contact form", () => {
  const ok = {
    name: "Priya",
    email: "",
    phone: "",
    job_title: "",
    organization_id: null,
    status: "lead",
  };
  it("accepts a contact with no organization", () => {
    expect(contactSchema.safeParse(ok).success).toBe(true);
  });
  it("checks the name, email and status", () => {
    expect(errors(contactSchema.safeParse({ ...ok, name: "" }))).toEqual({ name: "Enter a name" });
    expect(errors(contactSchema.safeParse({ ...ok, email: "priya" }))).toEqual({
      email: "Enter an email address like name@example.com",
    });
    expect(errors(contactSchema.safeParse({ ...ok, status: "vip" }))).toEqual({
      status: "Choose a status",
    });
  });
});

describe("deal form", () => {
  const ok = {
    name: "Fleet tracking",
    organization_id: 1,
    contact_id: null,
    stage: "new",
    value: "72000",
    probability: "10",
    close_date: "2027-01-15",
    lost_reason: "",
  };
  it("accepts a whole deal", () => {
    expect(dealSchema.safeParse(ok).success).toBe(true);
    expect(dealSchema.safeParse({ ...ok, value: "72,000" }).success).toBe(true);
    expect(dealSchema.safeParse({ ...ok, value: "0" }).success).toBe(true);
  });
  it("gives plain messages", () => {
    expect(errors(dealSchema.safeParse({ ...ok, name: "" }))).toEqual({ name: "Enter a name" });
    expect(errors(dealSchema.safeParse({ ...ok, organization_id: null }))).toEqual({
      organization_id: "Choose an organization",
    });
    for (const value of ["", "-5", "10.5", "abc"]) {
      expect(errors(dealSchema.safeParse({ ...ok, value }))).toEqual({
        value: "Enter a value in whole dollars, 0 or more",
      });
    }
    expect(errors(dealSchema.safeParse({ ...ok, value: "1000000000001" }))).toEqual({
      value: "Enter a value of $1,000,000,000,000 USD or less",
    });
    for (const probability of ["", "101", "-1", "5.5"]) {
      expect(errors(dealSchema.safeParse({ ...ok, probability }))).toEqual({
        probability: "Enter a probability from 0 to 100",
      });
    }
    expect(errors(dealSchema.safeParse({ ...ok, close_date: "" }))).toEqual({
      close_date: "Choose a close date",
    });
  });
});

describe("activity form", () => {
  const ok = {
    type: "call",
    contact_id: 3,
    deal_id: null,
    description: "Called about pricing",
    occurred_at: "2026-12-15T10:00",
    follow_up_date: "",
    done: false,
  };
  it("needs a contact or a deal, and a description", () => {
    expect(activitySchema.safeParse(ok).success).toBe(true);
    expect(activitySchema.safeParse({ ...ok, contact_id: null, deal_id: 4 }).success).toBe(true);
    expect(errors(activitySchema.safeParse({ ...ok, contact_id: null }))).toEqual({
      contact_id: "Choose a contact or a deal",
    });
    expect(errors(activitySchema.safeParse({ ...ok, description: " " }))).toEqual({
      description: "Enter a description",
    });
    expect(errors(activitySchema.safeParse({ ...ok, occurred_at: "" }))).toEqual({
      occurred_at: "Enter when it happened",
    });
  });
});
