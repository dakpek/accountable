import { z } from "zod";

/**
 * Validation for the four forms. Form values are kept as the user typed them
 * (numbers as text), and the messages are plain words shown under the field.
 */

const text = z.string().trim();
const name = text.min(1, "Enter a name").max(200, "Keep the name under 200 characters");

export const organizationSchema = z.object({
  name,
  website: text,
  industry: text,
  notes: text,
});
export type OrganizationValues = z.input<typeof organizationSchema>;

export const contactSchema = z.object({
  name,
  email: text.refine(
    (v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
    "Enter an email address like name@example.com",
  ),
  phone: text,
  job_title: text,
  organization_id: z.number().nullable(),
  status: z.enum(["lead", "qualified", "customer"], "Choose a status"),
});
export type ContactValues = z.input<typeof contactSchema>;

/** The same limit as the backend. */
const MAX_VALUE = 1_000_000_000_000;

export const dealSchema = z
  .object({
    name,
    organization_id: z.number().nullable(),
    contact_id: z.number().nullable(),
    stage: z.enum(["new", "qualified", "proposal", "negotiation", "won", "lost"], "Choose a stage"),
    value: text
      .refine((v) => /^\d+$/.test(v.replace(/,/g, "")), "Enter a value in whole dollars, 0 or more")
      .refine(
        (v) => !(parseWhole(v) > MAX_VALUE),
        "Enter a value of $1,000,000,000,000 USD or less",
      ),
    probability: text.refine(
      (v) => /^\d+$/.test(v) && Number(v) <= 100,
      "Enter a probability from 0 to 100",
    ),
    close_date: z.string().min(1, "Choose a close date"),
    lost_reason: text,
  })
  .refine((v) => v.organization_id !== null, {
    path: ["organization_id"],
    message: "Choose an organization",
  });
export type DealValues = z.input<typeof dealSchema>;

export const activitySchema = z
  .object({
    type: z.enum(["note", "call", "email"], "Choose a type"),
    contact_id: z.number().nullable(),
    deal_id: z.number().nullable(),
    description: text.min(1, "Enter a description"),
    occurred_at: z.string().min(1, "Enter when it happened"),
    follow_up_date: z.string(),
    done: z.boolean(),
  })
  .refine((v) => v.contact_id !== null || v.deal_id !== null, {
    path: ["contact_id"],
    message: "Choose a contact or a deal",
  });
export type ActivityValues = z.input<typeof activitySchema>;

/** "48,500" or "48500" to 48500. */
export function parseWhole(value: string): number {
  return Number(value.replace(/,/g, ""));
}
