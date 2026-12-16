import { useState } from "react";
import { Controller, useWatch, type UseFormReturn } from "react-hook-form";
import { useContacts } from "../../api/contacts";
import { useOrganizations } from "../../api/organizations";
import type { DealValues } from "../../lib/schemas";
import type { Contact } from "../../lib/types";
import { Combobox } from "../ui/Combobox";
import { Field, Warning } from "../ui/Field";
import s from "./forms.module.css";

/** A deal's organization and its main contact, who must work there (decision 7). */
export function DealPeople({ form }: { form: UseFormReturn<DealValues> }) {
  const { control, formState, setValue, getValues } = form;
  const organizations = useOrganizations().data ?? [];
  const contacts = useContacts().data ?? [];
  const [clearedContact, setClearedContact] = useState<Contact | null>(null);
  const organizationError = formState.errors.organization_id;
  const organizationId = useWatch({ control, name: "organization_id" });
  const orgContacts = contacts.filter(
    (c) => organizationId !== null && c.organization_id === organizationId,
  );
  const orgName = organizations.find((o) => o.id === organizationId)?.name;

  function changeOrganization(next: number | null) {
    const contactId = getValues("contact_id");
    // A contact cleared by an earlier change counts too: it comes back with its organization.
    const current = contacts.find((c) => c.id === contactId) ?? clearedContact;
    setValue("organization_id", next, { shouldValidate: formState.isSubmitted });
    if (current && current.organization_id !== next) {
      // Decision 7: the main contact must work at the deal's organization.
      setValue("contact_id", null);
      setClearedContact(current);
    } else {
      if (current) setValue("contact_id", current.id);
      setClearedContact(null);
    }
  }

  return (
    <>
      <div className={s.row}>
        <Field label="Organization" htmlFor="deal-org" required error={organizationError?.message}>
          <Combobox
            id="deal-org"
            value={organizationId}
            onChange={changeOrganization}
            options={organizations.map((o) => ({ value: o.id, label: o.name }))}
            placeholder="Choose an organization"
            searchPlaceholder="Search organizations"
            invalid={!!organizationError}
          />
        </Field>
        <Field
          label="Main contact"
          htmlFor="deal-contact"
          hint={organizationId === null ? "Choose the organization first" : undefined}
        >
          <Controller
            control={control}
            name="contact_id"
            render={({ field }) => (
              <Combobox
                id="deal-contact"
                value={field.value}
                onChange={(v) => {
                  field.onChange(v);
                  setClearedContact(null);
                }}
                options={orgContacts.map((c) => ({
                  value: c.id,
                  label: c.name,
                  hint: c.job_title,
                }))}
                placeholder="No main contact"
                searchPlaceholder="Search contacts"
                emptyText={
                  orgName ? `No contacts at ${orgName} yet.` : "Choose the organization first."
                }
                allowClear
                clearLabel="No main contact"
                disabled={organizationId === null}
              />
            )}
          />
        </Field>
      </div>
      {clearedContact && (
        <Warning>
          {clearedContact.name} doesn't work at {orgName ?? "this organization"}, so the deal will
          have no main contact. Choose someone at {orgName ?? "the new organization"}, or leave it
          empty.
        </Warning>
      )}
    </>
  );
}
