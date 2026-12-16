import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { useSaveContact } from "../../api/contacts";
import { useOrganizations } from "../../api/organizations";
import { contactSchema, type ContactValues } from "../../lib/schemas";
import { STATUS_STYLE, STATUSES } from "../../lib/stages";
import type { Contact, Status } from "../../lib/types";
import { Combobox } from "../ui/Combobox";
import { Field, Input } from "../ui/Field";
import { SegmentedControl } from "../ui/SegmentedControl";
import { FormDialog } from "./FormDialog";
import s from "./forms.module.css";

export interface ContactDefaults {
  organization_id?: number | null;
  status?: Status;
}

interface Props {
  contact?: Contact;
  defaults?: ContactDefaults;
  onClose: () => void;
  onSaved?: (contact: Contact) => void;
}

function savedValues(contact: Contact): ContactValues {
  return {
    name: contact.name,
    email: contact.email,
    phone: contact.phone,
    job_title: contact.job_title,
    organization_id: contact.organization_id,
    status: contact.status,
  };
}

function newValues(defaults: ContactDefaults = {}): ContactValues {
  return {
    name: "",
    email: "",
    phone: "",
    job_title: "",
    organization_id: defaults.organization_id ?? null,
    status: defaults.status ?? "lead",
  };
}

export function ContactForm({ contact, defaults, onClose, onSaved }: Props) {
  const save = useSaveContact();
  const organizations = useOrganizations().data ?? [];
  const { register, handleSubmit, control, formState } = useForm<ContactValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: contact ? savedValues(contact) : newValues(defaults),
  });
  const errors = formState.errors;

  const submit = handleSubmit((values) => {
    save.mutate(
      { id: contact?.id, data: contactSchema.parse(values) },
      {
        onSuccess: (saved) => {
          toast.success("Contact saved");
          onSaved?.(saved);
          onClose();
        },
      },
    );
  });

  return (
    <FormDialog
      formId="contact-form"
      title={contact ? "Edit contact" : "New contact"}
      saving={save.isPending}
      error={save.error}
      onSubmit={submit}
      onClose={onClose}
      initialFocusId="contact-name"
      onNavigate={onClose}
    >
      <Field label="Name" htmlFor="contact-name" required error={errors.name?.message}>
        <Input id="contact-name" invalid={!!errors.name} {...register("name")} />
      </Field>
      <div className={s.row}>
        <Field label="Job title" htmlFor="contact-title">
          <Input id="contact-title" {...register("job_title")} />
        </Field>
        <Field
          label="Organization"
          htmlFor="contact-org"
          hint="Leave empty for people such as freelancers"
        >
          <Controller
            control={control}
            name="organization_id"
            render={({ field }) => (
              <Combobox
                id="contact-org"
                value={field.value}
                onChange={field.onChange}
                options={organizations.map((o) => ({ value: o.id, label: o.name }))}
                placeholder="No organization"
                searchPlaceholder="Search organizations"
                allowClear
                clearLabel="No organization"
              />
            )}
          />
        </Field>
      </div>
      <div className={s.row}>
        <Field label="Email" htmlFor="contact-email" error={errors.email?.message}>
          <Input id="contact-email" type="email" invalid={!!errors.email} {...register("email")} />
        </Field>
        <Field label="Phone" htmlFor="contact-phone">
          <Input id="contact-phone" type="tel" {...register("phone")} />
        </Field>
      </div>
      <Field label="Status" htmlFor="contact-status" required error={errors.status?.message}>
        <Controller
          control={control}
          name="status"
          render={({ field }) => (
            <div id="contact-status">
              <SegmentedControl<Status>
                label="Status"
                value={field.value as Status}
                onChange={field.onChange}
                segments={STATUSES.map((st) => ({ value: st, label: STATUS_STYLE[st].label }))}
              />
            </div>
          )}
        />
      </Field>
    </FormDialog>
  );
}
