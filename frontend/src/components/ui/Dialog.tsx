import { X } from "lucide-react";
import { Dialog as RadixDialog } from "radix-ui";
import type { ReactNode } from "react";
import { Button, IconButton } from "./Button";
import s from "./ui.module.css";

interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
  /** The id of the field to start on, without selecting its text. */
  initialFocusId?: string;
}

/** A modal dialog. Escape and the close button close it. Focus starts on the first field or button, or on `initialFocusId`. */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  wide,
  initialFocusId,
}: DialogProps) {
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className={s.overlay} />
        <RadixDialog.Content
          className={`${s.dialog} ${wide ? s.dialogWide : ""}`}
          onOpenAutoFocus={(event) => {
            const field = initialFocusId && document.getElementById(initialFocusId);
            if (!field) return;
            event.preventDefault();
            field.focus();
          }}
          {...(description ? {} : { "aria-describedby": undefined })}
        >
          <RadixDialog.Title className={s.dialogTitle}>{title}</RadixDialog.Title>
          {description ? (
            <RadixDialog.Description className={s.dialogDescription}>
              {description}
            </RadixDialog.Description>
          ) : null}
          {children && <div className={s.dialogBody}>{children}</div>}
          {footer && <div className={s.dialogFooter}>{footer}</div>}
          {/* Last in the tab order, so focus starts on the first field or on Cancel. */}
          <RadixDialog.Close asChild>
            <IconButton label="Close" className={s.dialogClose}>
              <X />
            </IconButton>
          </RadixDialog.Close>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  children?: ReactNode;
  confirmLabel: string;
  onConfirm?: () => void;
  busy?: boolean;
  /** Nothing can be confirmed yet, as while the linked records are counted. */
  disabled?: boolean;
  /** Leave out the confirm button, as for a contact who can't be deleted. */
  blocked?: boolean;
}

/** Asks before a delete. The confirm button is Raspberry (R21). */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  children,
  confirmLabel,
  onConfirm,
  busy,
  disabled,
  blocked,
}: ConfirmDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      footer={
        <>
          <Button variant="plain" onClick={() => onOpenChange(false)}>
            {blocked ? "Close" : "Cancel"}
          </Button>
          {!blocked && (
            <Button variant="danger" onClick={onConfirm} disabled={busy || disabled}>
              {busy ? "Deleting..." : confirmLabel}
            </Button>
          )}
        </>
      }
    >
      {children}
    </Dialog>
  );
}
