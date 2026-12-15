import { zodResolver } from "@hookform/resolvers/zod";
import { addMonths } from "date-fns";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { useContacts } from "../../api/contacts";
import { useSaveDeal } from "../../api/deals";
import { useOrganizations } from "../../api/organizations";
import { todayIso, toIsoDate } from "../../lib/dates";
import { dealSchema, parseWhole, type DealValues } from "../../lib/schemas";
import { DEFAULT_PROBABILITY, STAGE_STYLE, STAGES, isOpen } from "../../lib/stages";
import type { Contact, Deal, Stage } from "../../lib/types";
import { Button } from "../ui/Button";
import { Combobox } from "../ui/Combobox";
import { Dialog } from "../ui/Dialog";
import { AffixInput, Field, Input, Textarea, Warning, formStyles } from "../ui/Field";
import { ServerError } from "./ServerError";
import s from "./forms.module.css";

export interface DealDefaults {
  organization_id?: number | null;
  contact_id?: number | null;
  stage?: Stage;
}

interface Props {
  deal?: Deal;
  defaults?: DealDefaults;
  onClose: () => void;
  onSaved?: (deal: Deal) => void;
}

export function DealForm({ deal, defaults, onClose, onSaved }: Props) {
  const save = useSaveDeal();
  const organizations = useOrganizations().data ?? [];
  const contacts = useContacts().data ?? [];
  const initialStage = deal?.stage ?? defaults?.stage ?? "new";
  const [probabilityEdited, setProbabilityEdited] = useState(false);
  const [closeDateEdited, setCloseDateEdited] = useState(false);
  const [clearedContact, setClearedContact] = useState<Contact | null>(null);

  /** The close date for a stage: today on a change to Won or Lost (R20), otherwise the deal's own date. */
  function closeDateAt(at: Stage): string {
    if (!isOpen(at) && at !== deal?.stage) return todayIso();
    return deal?.close_date ?? toIsoDate(addMonths(new Date(), 1));
  }

  const { register, handleSubmit, control, formState, setValue, getValues } = useForm<DealValues>({
    resolver: zodResolver(dealSchema),
    defaultValues: {
      name: deal?.name ?? "",
      organization_id: deal?.organization_id ?? defaults?.organization_id ?? null,
      contact_id: deal ? deal.contact_id : (defaults?.contact_id ?? null),
      stage: initialStage,
      value: deal ? String(deal.value) : "",
      probability: String(deal?.probability ?? DEFAULT_PROBABILITY[initialStage]),
      close_date: closeDateAt(initialStage),
      lost_reason: deal?.lost_reason ?? "",
    },
  });
  const errors = formState.errors;
  const organizationId = useWatch({ control, name: "organization_id" });
  const stage = useWatch({ control, name: "stage" }) as Stage;
  const orgContacts = contacts.filter((c) => organizationId !== null && c.organization_id === organizationId);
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

  function changeStage(next: Stage) {
    setValue("stage", next);
    // R16: the probability follows the stage unless it was typed in. Back at the saved stage, it's as saved.
    if (!probabilityEdited) setValue("probability", String(next === deal?.stage ? deal.probability : DEFAULT_PROBABILITY[next]));
    if (!closeDateEdited) setValue("close_date", closeDateAt(next));
  }

  const submit = handleSubmit((values) => {
    const parsed = dealSchema.parse(values);
    save.mutate(
      {
        id: deal?.id,
        data: {
          name: parsed.name,
          organization_id: parsed.organization_id!,
          contact_id: parsed.contact_id,
          stage: parsed.stage,
          value: parseWhole(parsed.value),
          probability: Number(parsed.probability),
          probability_edited: probabilityEdited,
          close_date: parsed.close_date,
          close_date_edited: closeDateEdited,
          lost_reason: parsed.stage === "lost" ? parsed.lost_reason : "",
        },
      },
      {
        onSuccess: (saved) => {
          toast.success("Deal saved");
          onSaved?.(saved);
          onClose();
        },
      },
    );
  });

  const probabilityField = register("probability");

  return (
    <Dialog
      open
      wide
      onOpenChange={(open) => !open && onClose()}
      title={deal ? "Edit deal" : "New deal"}
      footer={
        <>
          <Button variant="plain" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="deal-form" disabled={save.isPending}>
            {save.isPending ? "Saving..." : "Save"}
          </Button>
        </>
      }
    >
      <form id="deal-form" className={s.form} onSubmit={submit} noValidate>
        <Field label="Name" htmlFor="deal-name" required error={errors.name?.message}>
          <Input id="deal-name" autoFocus invalid={!!errors.name} {...register("name")} />
        </Field>
        <div className={s.row}>
          <Field label="Organization" htmlFor="deal-org" required error={errors.organization_id?.message}>
            <Combobox
              id="deal-org"
              value={organizationId}
              onChange={changeOrganization}
              options={organizations.map((o) => ({ value: o.id, label: o.name }))}
              placeholder="Choose an organization"
              searchPlaceholder="Search organizations"
              invalid={!!errors.organization_id}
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
                  options={orgContacts.map((c) => ({ value: c.id, label: c.name, hint: c.job_title }))}
                  placeholder="No main contact"
                  searchPlaceholder="Search contacts"
                  emptyText={orgName ? `No contacts at ${orgName} yet.` : "Choose the organization first."}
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
            {clearedContact.name} doesn't work at {orgName ?? "this organization"}, so the deal will have no main contact. Choose
            someone at {orgName ?? "the new organization"}, or leave it empty.
          </Warning>
        )}
        <div className={s.row3}>
          <Field label="Stage" htmlFor="deal-stage" required>
            <select
              id="deal-stage"
              className={`${formStyles.input} ${s.select}`}
              value={stage}
              onChange={(e) => changeStage(e.target.value as Stage)}
            >
              {STAGES.map((st) => (
                <option key={st} value={st}>
                  {STAGE_STYLE[st].label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Value" htmlFor="deal-value" required error={errors.value?.message}>
            <AffixInput id="deal-value" prefix="$" suffix="USD" inputMode="numeric" invalid={!!errors.value} {...register("value")} />
          </Field>
          <Field label="Probability of close" htmlFor="deal-probability" error={errors.probability?.message}>
            <AffixInput
              id="deal-probability"
              suffix="%"
              inputMode="numeric"
              invalid={!!errors.probability}
              {...probabilityField}
              onChange={(e) => {
                setProbabilityEdited(true);
                return probabilityField.onChange(e);
              }}
            />
          </Field>
        </div>
        <div className={s.row}>
          <Field
            label={stage === "won" || stage === "lost" ? "Close date" : "Expected close date"}
            htmlFor="deal-close"
            required
            error={errors.close_date?.message}
          >
            <Input id="deal-close" type="date" mono invalid={!!errors.close_date} {...register("close_date", { onChange: () => setCloseDateEdited(true) })} />
          </Field>
        </div>
        {stage === "lost" && (
          <Field label="Lost reason" htmlFor="deal-lost-reason" hint="Optional">
            <Textarea id="deal-lost-reason" rows={2} {...register("lost_reason")} />
          </Field>
        )}
        <ServerError error={save.error} />
      </form>
    </Dialog>
  );
}
