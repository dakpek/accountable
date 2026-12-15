import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { useSaveOrganization } from "../../api/organizations";
import { organizationSchema, type OrganizationValues } from "../../lib/schemas";
import type { Organization } from "../../lib/types";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { Field, Input, Textarea } from "../ui/Field";
import { ServerError } from "./ServerError";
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
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={organization ? "Edit organization" : "New organization"}
      footer={
        <>
          <Button variant="plain" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="organization-form" disabled={save.isPending}>
            {save.isPending ? "Saving..." : "Save"}
          </Button>
        </>
      }
    >
      <form id="organization-form" className={s.form} onSubmit={submit} noValidate>
        <Field label="Name" htmlFor="org-name" required error={errors.name?.message}>
          <Input id="org-name" autoFocus invalid={!!errors.name} {...register("name")} />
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
        <ServerError error={save.error} />
      </form>
    </Dialog>
  );
}
