import { zodResolver } from "@hookform/resolvers/zod";
import { addMonths } from "date-fns";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { useSaveDeal } from "../../api/deals";
import { todayIso, toIsoDate } from "../../lib/dates";
import { dealSchema, parseWhole, type DealValues } from "../../lib/schemas";
import { DEFAULT_PROBABILITY, STAGE_STYLE, STAGES, isOpen } from "../../lib/stages";
import type { Deal, Stage } from "../../lib/types";
import { AffixInput, Field, Input, Textarea, formStyles } from "../ui/Field";
import { DealPeople } from "./DealPeople";
import { FormDialog } from "./FormDialog";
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

/** The close date for a stage: today on a change to Won or Lost (R20), otherwise the deal's own date. */
function closeDateAt(stage: Stage, deal?: Deal): string {
  if (!isOpen(stage) && stage !== deal?.stage) return todayIso();
  return deal?.close_date ?? toIsoDate(addMonths(new Date(), 1));
}

/** The probability for a stage: as saved at the saved stage, otherwise the stage's own (R16). */
function probabilityAt(stage: Stage, deal?: Deal): string {
  return String(stage === deal?.stage ? deal.probability : DEFAULT_PROBABILITY[stage]);
}

function savedValues(deal: Deal): DealValues {
  return {
    name: deal.name,
    organization_id: deal.organization_id,
    contact_id: deal.contact_id,
    stage: deal.stage,
    value: String(deal.value),
    probability: String(deal.probability),
    close_date: deal.close_date,
    lost_reason: deal.lost_reason,
  };
}

function newValues(defaults: DealDefaults = {}): DealValues {
  const stage = defaults.stage ?? "new";
  return {
    name: "",
    organization_id: defaults.organization_id ?? null,
    contact_id: defaults.contact_id ?? null,
    stage,
    value: "",
    probability: probabilityAt(stage),
    close_date: closeDateAt(stage),
    lost_reason: "",
  };
}

export function DealForm({ deal, defaults, onClose, onSaved }: Props) {
  const save = useSaveDeal();
  const [probabilityEdited, setProbabilityEdited] = useState(false);
  const [closeDateEdited, setCloseDateEdited] = useState(false);
  const form = useForm<DealValues>({
    resolver: zodResolver(dealSchema),
    defaultValues: deal ? savedValues(deal) : newValues(defaults),
  });
  const { register, handleSubmit, control, formState, setValue } = form;
  const errors = formState.errors;
  const stage = useWatch({ control, name: "stage" }) as Stage;

  function changeStage(next: Stage) {
    setValue("stage", next);
    // R16: the probability follows the stage unless it was typed in. Back at the saved stage, it's as saved.
    if (!probabilityEdited) setValue("probability", probabilityAt(next, deal));
    if (!closeDateEdited) setValue("close_date", closeDateAt(next, deal));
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
    <FormDialog
      formId="deal-form"
      title={deal ? "Edit deal" : "New deal"}
      wide
      saving={save.isPending}
      error={save.error}
      onSubmit={submit}
      onClose={onClose}
      initialFocusId="deal-name"
    >
      <Field label="Name" htmlFor="deal-name" required error={errors.name?.message}>
        <Input id="deal-name" invalid={!!errors.name} {...register("name")} />
      </Field>
      <DealPeople form={form} />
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
          <AffixInput
            id="deal-value"
            prefix="$"
            suffix="USD"
            inputMode="numeric"
            invalid={!!errors.value}
            {...register("value")}
          />
        </Field>
        <Field
          label="Probability of close"
          htmlFor="deal-probability"
          error={errors.probability?.message}
        >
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
          label={isOpen(stage) ? "Expected close date" : "Close date"}
          htmlFor="deal-close"
          required
          error={errors.close_date?.message}
        >
          <Input
            id="deal-close"
            type="date"
            mono
            invalid={!!errors.close_date}
            {...register("close_date", { onChange: () => setCloseDateEdited(true) })}
          />
        </Field>
      </div>
      {stage === "lost" && (
        <Field label="Lost reason" htmlFor="deal-lost-reason" hint="Optional">
          <Textarea id="deal-lost-reason" rows={2} {...register("lost_reason")} />
        </Field>
      )}
    </FormDialog>
  );
}
