import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { useSaveActivity } from "../../api/activities";
import { useContacts } from "../../api/contacts";
import { useDeals } from "../../api/deals";
import { parseLocalDateTime, toLocalInput, toLocalSeconds } from "../../lib/dates";
import { activitySchema, type ActivityValues } from "../../lib/schemas";
import { ACTIVITY_TYPES, TYPE_STYLE } from "../../lib/stages";
import type { Activity, ActivityType } from "../../lib/types";
import { Button } from "../ui/Button";
import { Combobox } from "../ui/Combobox";
import { Dialog } from "../ui/Dialog";
import { Field, Input, Textarea } from "../ui/Field";
import { SegmentedControl } from "../ui/SegmentedControl";
import { ServerError } from "./ServerError";
import s from "./forms.module.css";

export interface ActivityDefaults {
  contact_id?: number | null;
  deal_id?: number | null;
  type?: ActivityType;
}

interface Props {
  activity?: Activity;
  defaults?: ActivityDefaults;
  onClose: () => void;
}

export function ActivityForm({ activity, defaults, onClose }: Props) {
  const save = useSaveActivity();
  const contacts = useContacts().data ?? [];
  const deals = useDeals().data ?? [];
  // The field shows minutes. The seconds are kept too, so entries in the same minute stay in order.
  const [initialTime] = useState(() => activity?.occurred_at ?? toLocalSeconds(new Date()));
  const { register, handleSubmit, control, formState, setValue } = useForm<ActivityValues>({
    resolver: zodResolver(activitySchema),
    defaultValues: {
      type: (activity?.type as ActivityType | undefined) ?? defaults?.type ?? "note",
      contact_id: activity ? activity.contact_id : (defaults?.contact_id ?? null),
      deal_id: activity ? activity.deal_id : (defaults?.deal_id ?? null),
      description: activity?.description ?? "",
      occurred_at: toLocalInput(parseLocalDateTime(initialTime)),
      follow_up_date: activity?.follow_up_date ?? "",
      done: activity?.done ?? false,
    },
  });
  const errors = formState.errors;
  const followUp = useWatch({ control, name: "follow_up_date" });

  const submit = handleSubmit((values) => {
    const parsed = activitySchema.parse(values);
    save.mutate(
      {
        id: activity?.id,
        data: {
          ...parsed,
          occurred_at: parsed.occurred_at === initialTime.slice(0, 16) ? initialTime : parsed.occurred_at,
          follow_up_date: parsed.follow_up_date || null,
          done: parsed.follow_up_date ? parsed.done : false,
        },
      },
      {
        onSuccess: () => {
          toast.success(activity ? "Activity saved" : "Activity logged");
          onClose();
        },
      },
    );
  });

  return (
    <Dialog
      open
      wide
      onOpenChange={(open) => !open && onClose()}
      title={activity ? "Edit activity" : "Log activity"}
      footer={
        <>
          <Button variant="plain" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="activity-form" disabled={save.isPending}>
            {save.isPending ? "Saving..." : "Save"}
          </Button>
        </>
      }
    >
      <form id="activity-form" className={s.form} onSubmit={submit} noValidate>
        <Field label="Type" htmlFor="activity-type" required>
          <Controller
            control={control}
            name="type"
            render={({ field }) => (
              <div id="activity-type">
                <SegmentedControl<ActivityType>
                  label="Type"
                  value={field.value as ActivityType}
                  onChange={field.onChange}
                  segments={ACTIVITY_TYPES.map((t) => ({ value: t, label: TYPE_STYLE[t].label }))}
                />
              </div>
            )}
          />
        </Field>
        <Field label="Description" htmlFor="activity-description" required error={errors.description?.message}>
          <Textarea id="activity-description" rows={3} autoFocus invalid={!!errors.description} {...register("description")} />
        </Field>
        <div className={s.row}>
          <Field label="Contact" htmlFor="activity-contact" error={errors.contact_id?.message}>
            <Controller
              control={control}
              name="contact_id"
              render={({ field }) => (
                <Combobox
                  id="activity-contact"
                  value={field.value}
                  onChange={field.onChange}
                  options={contacts.map((c) => ({ value: c.id, label: c.name, hint: c.organization_name ?? undefined }))}
                  placeholder="No contact"
                  searchPlaceholder="Search contacts"
                  allowClear
                  clearLabel="No contact"
                  invalid={!!errors.contact_id}
                />
              )}
            />
          </Field>
          <Field label="Deal" htmlFor="activity-deal">
            <Controller
              control={control}
              name="deal_id"
              render={({ field }) => (
                <Combobox
                  id="activity-deal"
                  value={field.value}
                  onChange={field.onChange}
                  options={deals.map((d) => ({ value: d.id, label: d.name, hint: d.organization_name }))}
                  placeholder="No deal"
                  searchPlaceholder="Search deals"
                  allowClear
                  clearLabel="No deal"
                />
              )}
            />
          </Field>
        </div>
        <div className={s.row}>
          <Field label="When it happened" htmlFor="activity-when" required error={errors.occurred_at?.message}>
            <Input id="activity-when" type="datetime-local" mono invalid={!!errors.occurred_at} {...register("occurred_at")} />
          </Field>
          <Field label="Follow-up date" htmlFor="activity-follow-up" hint="Optional. Shows on the dashboard until it's done.">
            <Input
              id="activity-follow-up"
              type="date"
              mono
              {...register("follow_up_date", { onChange: (e) => !e.target.value && setValue("done", false) })}
            />
          </Field>
        </div>
        {followUp && (
          <label className={s.checkboxRow}>
            <input type="checkbox" {...register("done")} />
            Follow-up done
          </label>
        )}
        <ServerError error={save.error} />
      </form>
    </Dialog>
  );
}
