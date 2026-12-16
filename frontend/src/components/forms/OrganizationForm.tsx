import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { useSaveOrganization } from "../../api/organizations";
import { organizationSchema, type OrganizationValues } from "../../lib/schemas";
import type { Organization } from "../../lib/types";
import { Field, Input, Textarea } from "../ui/Field";
import { FormDialog } from "./FormDialog";
import s from "./forms.module.css";

interface Props {
  organization?: Organization;
  onClose: () => void;
  onSaved?: (organization: Organization) => void;
}

export function OrganizationForm({ organization, onClose, onSaved }: Props) {
  const save = useSaveOrganization();
  const { register, handleSubmit, formState } = useForm<OrganizationValues>({
    resolver: zodResolver(organizationSchema),
    defaultValues: {
      name: organization?.name ?? "",
      industry: organization?.industry ?? "",
      website: organization?.website ?? "",
      notes: organization?.notes ?? "",
    },
  });
  const errors = formState.errors;

  const submit = handleSubmit((values) => {
    save.mutate(
      { id: organization?.id, data: organizationSchema.parse(values) },
      {
        onSuccess: (saved) => {
          toast.success("Organization saved");
          onSaved?.(saved);
          onClose();
        },
      },
    );
  });

  return (
    <FormDialog
      formId="organization-form"
      title={organization ? "Edit organization" : "New organization"}
      saving={save.isPending}
      error={save.error}
      onSubmit={submit}
      onClose={onClose}
      initialFocusId="org-name"
    >
      <Field label="Name" htmlFor="org-name" required error={errors.name?.message}>
        <Input id="org-name" invalid={!!errors.name} {...register("name")} />
      </Field>
      <div className={s.row}>
        <Field label="Industry" htmlFor="org-industry">
          <Input id="org-industry" placeholder="Software" {...register("industry")} />
        </Field>
        <Field label="Website" htmlFor="org-website">
          <Input id="org-website" placeholder="https://example.com" {...register("website")} />
        </Field>
      </div>
      <Field label="Notes" htmlFor="org-notes">
        <Textarea id="org-notes" rows={3} {...register("notes")} />
      </Field>
    </FormDialog>
  );
}
