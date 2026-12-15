import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import type { Activity, Contact, Deal, Organization } from "../lib/types";
import {
  DeleteActivityDialog,
  DeleteContactDialog,
  DeleteDealDialog,
  DeleteOrganizationDialog,
} from "./DeleteDialogs";
import { ActivityForm, type ActivityDefaults } from "./forms/ActivityForm";
import { ContactForm, type ContactDefaults } from "./forms/ContactForm";
import { DealForm, type DealDefaults } from "./forms/DealForm";
import { OrganizationForm } from "./forms/OrganizationForm";

/**
 * Every add, edit and delete dialog, opened from anywhere: table rows, record
 * pages, the pipeline and the dashboard all share the same forms.
 */

type After = { onDeleted?: () => void };

type Open =
  | { kind: "organization"; organization?: Organization; onSaved?: (o: Organization) => void }
  | { kind: "contact"; contact?: Contact; defaults?: ContactDefaults; onSaved?: (c: Contact) => void }
  | { kind: "deal"; deal?: Deal; defaults?: DealDefaults; onSaved?: (d: Deal) => void }
  | { kind: "activity"; activity?: Activity; defaults?: ActivityDefaults }
  | ({ kind: "delete-organization"; organization: Pick<Organization, "id" | "name"> } & After)
  | ({ kind: "delete-contact"; contact: Pick<Contact, "id" | "name"> } & After)
  | ({ kind: "delete-deal"; deal: Pick<Deal, "id" | "name"> } & After)
  | ({ kind: "delete-activity"; activity: Activity } & After);

interface Actions {
  newOrganization: (onSaved?: (o: Organization) => void) => void;
  editOrganization: (organization: Organization) => void;
  deleteOrganization: (organization: Pick<Organization, "id" | "name">, onDeleted?: () => void) => void;
  newContact: (defaults?: ContactDefaults, onSaved?: (c: Contact) => void) => void;
  editContact: (contact: Contact) => void;
  deleteContact: (contact: Pick<Contact, "id" | "name">, onDeleted?: () => void) => void;
  newDeal: (defaults?: DealDefaults, onSaved?: (d: Deal) => void) => void;
  editDeal: (deal: Deal) => void;
  deleteDeal: (deal: Pick<Deal, "id" | "name">, onDeleted?: () => void) => void;
  logActivity: (defaults?: ActivityDefaults) => void;
  editActivity: (activity: Activity) => void;
  deleteActivity: (activity: Activity) => void;
}

const ActionsContext = createContext<Actions | null>(null);

export function ActionsProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<Open | null>(null);
  const close = () => setOpen(null);

  const actions = useMemo<Actions>(
    () => ({
      newOrganization: (onSaved) => setOpen({ kind: "organization", onSaved }),
      editOrganization: (organization) => setOpen({ kind: "organization", organization }),
      deleteOrganization: (organization, onDeleted) => setOpen({ kind: "delete-organization", organization, onDeleted }),
      newContact: (defaults, onSaved) => setOpen({ kind: "contact", defaults, onSaved }),
      editContact: (contact) => setOpen({ kind: "contact", contact }),
      deleteContact: (contact, onDeleted) => setOpen({ kind: "delete-contact", contact, onDeleted }),
      newDeal: (defaults, onSaved) => setOpen({ kind: "deal", defaults, onSaved }),
      editDeal: (deal) => setOpen({ kind: "deal", deal }),
      deleteDeal: (deal, onDeleted) => setOpen({ kind: "delete-deal", deal, onDeleted }),
      logActivity: (defaults) => setOpen({ kind: "activity", defaults }),
      editActivity: (activity) => setOpen({ kind: "activity", activity }),
      deleteActivity: (activity) => setOpen({ kind: "delete-activity", activity }),
    }),
    [],
  );

  return (
    <ActionsContext.Provider value={actions}>
      {children}
      {open?.kind === "organization" && (
        <OrganizationForm organization={open.organization} onSaved={open.onSaved} onClose={close} />
      )}
      {open?.kind === "contact" && (
        <ContactForm contact={open.contact} defaults={open.defaults} onSaved={open.onSaved} onClose={close} />
      )}
      {open?.kind === "deal" && <DealForm deal={open.deal} defaults={open.defaults} onSaved={open.onSaved} onClose={close} />}
      {open?.kind === "activity" && <ActivityForm activity={open.activity} defaults={open.defaults} onClose={close} />}
      {open?.kind === "delete-organization" && (
        <DeleteOrganizationDialog organization={open.organization} onClose={close} onDeleted={open.onDeleted} />
      )}
      {open?.kind === "delete-contact" && (
        <DeleteContactDialog contact={open.contact} onClose={close} onDeleted={open.onDeleted} />
      )}
      {open?.kind === "delete-deal" && <DeleteDealDialog deal={open.deal} onClose={close} onDeleted={open.onDeleted} />}
      {open?.kind === "delete-activity" && (
        <DeleteActivityDialog activity={open.activity} onClose={close} onDeleted={open.onDeleted} />
      )}
    </ActionsContext.Provider>
  );
}

export function useActions(): Actions {
  const actions = useContext(ActionsContext);
  if (!actions) throw new Error("useActions must be used inside ActionsProvider");
  return actions;
}
