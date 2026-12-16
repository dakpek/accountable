import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { toast } from "sonner";
import { useDeleteActivity } from "../api/activities";
import { errorMessage } from "../api/client";
import { fetchContactImpact, useDeleteContact } from "../api/contacts";
import { useDeleteDeal } from "../api/deals";
import { fetchOrganizationImpact, useDeleteOrganization } from "../api/organizations";
import { plural } from "../lib/format";
import { TYPE_STYLE } from "../lib/stages";
import type { Activity, Contact, Deal, Organization } from "../lib/types";
import { ConfirmDialog } from "./ui/Dialog";
import s from "./forms/forms.module.css";

interface Common {
  onClose: () => void;
  onDeleted?: () => void;
}

function listCounts(parts: string[]): string {
  if (parts.length === 1) return parts[0];
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

/** Without the linked records, the dialog can't say what a delete would take with it, so it isn't offered. */
function ImpactError({ error }: { error: unknown }) {
  return (
    <p className={s.serverError} role="alert">
      The linked records couldn't be checked, so nothing can be deleted yet. {errorMessage(error)}
    </p>
  );
}

export function DeleteOrganizationDialog({
  organization,
  onClose,
  onDeleted,
}: Common & { organization: Pick<Organization, "id" | "name"> }) {
  const impact = useQuery({
    queryKey: ["organizations", organization.id, "delete-impact"],
    queryFn: () => fetchOrganizationImpact(organization.id),
    gcTime: 0,
  });
  const remove = useDeleteOrganization();
  const counts = impact.data;
  const parts = counts
    ? [
        plural(counts.contacts, "contact"),
        plural(counts.deals, "deal"),
        plural(counts.activities, "activity", "activities"),
      ]
    : [];
  const nothing = counts && counts.contacts + counts.deals + counts.activities === 0;

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Delete ${organization.name}?`}
      confirmLabel="Delete organization"
      busy={remove.isPending}
      disabled={!counts}
      onConfirm={() =>
        remove.mutate(organization.id, doneHandlers(onClose, onDeleted, "Organization"))
      }
    >
      {impact.error && !counts ? (
        <ImpactError error={impact.error} />
      ) : (
        <p>
          {!counts
            ? "Counting the linked records..."
            : nothing
              ? "Nothing else is linked to it."
              : `This also deletes ${listCounts(parts.filter((p) => !p.startsWith("no ")))}.`}
        </p>
      )}
    </ConfirmDialog>
  );
}

/** What happens after a delete: a toast, close the dialog, then the caller's follow-up. */
function doneHandlers(onClose: () => void, onDeleted: (() => void) | undefined, what: string) {
  return {
    onSuccess: () => {
      toast.success(`${what} deleted`);
      onClose();
      onDeleted?.();
    },
    onError: (error: unknown) => toast.error(errorMessage(error)),
  };
}

export function DeleteContactDialog({
  contact,
  onClose,
  onDeleted,
}: Common & { contact: Pick<Contact, "id" | "name"> }) {
  const impact = useQuery({
    queryKey: ["contacts", contact.id, "delete-impact"],
    queryFn: () => fetchContactImpact(contact.id),
    gcTime: 0,
  });
  const remove = useDeleteContact();
  const blocking = impact.data?.blocking_deals ?? [];
  const blocked = blocking.length > 0;

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={blocked ? `${contact.name} can't be deleted yet` : `Delete ${contact.name}?`}
      confirmLabel="Delete contact"
      blocked={blocked}
      busy={remove.isPending}
      disabled={!impact.data}
      onConfirm={() => remove.mutate(contact.id, doneHandlers(onClose, onDeleted, "Contact"))}
    >
      {impact.error && !impact.data ? (
        <ImpactError error={impact.error} />
      ) : !impact.data ? (
        <p>Checking the linked records...</p>
      ) : blocked ? (
        <>
          <p>
            {contact.name} is the main contact on {plural(blocking.length, "deal")}. Give{" "}
            {blocking.length === 1 ? "it" : "each one"} another contact first.
          </p>
          <ul className={s.blockingList}>
            {blocking.map((d) => (
              <li key={d.id}>
                <Link to={`/deals/${d.id}`} onClick={onClose}>
                  {d.name}
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p>
          {impact.data.activities > 0
            ? `This also deletes ${plural(impact.data.activities, "activity", "activities")} linked only to them. `
            : ""}
          Activities also linked to a deal stay on that deal.
        </p>
      )}
    </ConfirmDialog>
  );
}

export function DeleteDealDialog({
  deal,
  onClose,
  onDeleted,
}: Common & { deal: Pick<Deal, "id" | "name"> }) {
  const remove = useDeleteDeal();
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Delete ${deal.name}?`}
      confirmLabel="Delete deal"
      busy={remove.isPending}
      onConfirm={() => remove.mutate(deal.id, doneHandlers(onClose, onDeleted, "Deal"))}
    >
      <p>
        This also deletes its stage changes and the activities linked only to it. Activities also
        linked to a contact stay on that contact's timeline.
      </p>
    </ConfirmDialog>
  );
}

export function DeleteActivityDialog({
  activity,
  onClose,
  onDeleted,
}: Common & { activity: Activity }) {
  const remove = useDeleteActivity();
  const label = TYPE_STYLE[activity.type].label.toLowerCase();
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Delete this ${label}?`}
      confirmLabel={`Delete ${label}`}
      busy={remove.isPending}
      onConfirm={() =>
        remove.mutate(
          activity.id,
          doneHandlers(onClose, onDeleted, TYPE_STYLE[activity.type].label),
        )
      }
    >
      <p>"{activity.description}" will be removed from every timeline it shows on.</p>
    </ConfirmDialog>
  );
}
