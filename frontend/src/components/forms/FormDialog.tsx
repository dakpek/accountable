import type { FormEventHandler, ReactNode } from "react";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { ServerError } from "./ServerError";
import s from "./forms.module.css";

interface Props {
  /** Links the Save button, in the dialog's footer, to the form. */
  formId: string;
  title: string;
  wide?: boolean;
  saving: boolean;
  error: unknown;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onClose: () => void;
  /** The id of the field to type in first. */
  initialFocusId: string;
  /** Called when a link in the server's error is followed. */
  onNavigate?: () => void;
  children: ReactNode;
}

/** The dialog around every form: Cancel and Save, and what the server said if the save failed. */
export function FormDialog({
  formId,
  title,
  wide,
  saving,
  error,
  onSubmit,
  onClose,
  initialFocusId,
  onNavigate,
  children,
}: Props) {
  return (
    <Dialog
      open
      wide={wide}
      onOpenChange={(open) => !open && onClose()}
      initialFocusId={initialFocusId}
      title={title}
      footer={
        <>
          <Button variant="plain" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={formId} disabled={saving}>
            {saving ? "Saving..." : "Save"}
          </Button>
        </>
      }
    >
      <form id={formId} className={s.form} onSubmit={onSubmit} noValidate>
        {children}
        <ServerError error={error} onNavigate={onNavigate} />
      </form>
    </Dialog>
  );
}
