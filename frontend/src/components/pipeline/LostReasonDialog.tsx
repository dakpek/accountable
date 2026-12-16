import { useState } from "react";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { Field, Textarea } from "../ui/Field";

/**
 * Asks why a deal was lost (decision 8). The reason is optional: Skip leaves it
 * empty, and closing the dialog doesn't stop the move.
 */
export function LostReasonDialog({
  dealName,
  onDone,
}: {
  dealName: string;
  onDone: (reason: string | null) => void;
}) {
  const [reason, setReason] = useState("");
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onDone(null)}
      title="Why was it lost?"
      description={`${dealName} is now Lost. A reason helps when you look back. It's optional.`}
      footer={
        <>
          <Button variant="plain" onClick={() => onDone(null)}>
            Skip
          </Button>
          <Button onClick={() => onDone(reason.trim() || null)}>Save reason</Button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onDone(reason.trim() || null);
        }}
      >
        <Field label="Lost reason" htmlFor="lost-reason">
          <Textarea
            id="lost-reason"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Chose a cheaper vendor"
          />
        </Field>
      </form>
    </Dialog>
  );
}
