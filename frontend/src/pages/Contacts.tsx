import { useMemo, useState } from "react";
import { Link } from "react-router";
import { useActions } from "../components/Actions";
import { DataTable, tableStyles as t, type TableColumn } from "../components/DataTable";
import { PageHeader } from "../components/layout/PageHeader";
import { StatusBadge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { LoadError, Loading } from "../components/ui/EmptyState";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import { useContacts } from "../api/contacts";
import { STATUS_STYLE, STATUSES } from "../lib/stages";
import type { Contact, Status } from "../lib/types";

type Filter = "all" | Status;

export function Contacts() {
  const { data, error, isLoading } = useContacts();
  const actions = useActions();
  const [filter, setFilter] = useState<Filter>("all");
  const all = data ?? [];
  const rows = filter === "all" ? all : all.filter((c) => c.status === filter);

  const columns = useMemo<TableColumn<Contact>[]>(
    () => [
      {
        id: "name",
        header: "Name",
        value: (c) => c.name,
        cell: (c) => <span className={t.primaryCell}>{c.name}</span>,
      },
      {
        id: "organization",
        header: "Organization",
        value: (c) => c.organization_name,
        cell: (c) =>
          c.organization_id ? (
            <Link to={`/organizations/${c.organization_id}`} onClick={(e) => e.stopPropagation()}>
              {c.organization_name}
            </Link>
          ) : (
            <span className={t.secondary}>No organization</span>
          ),
      },
      { id: "job_title", header: "Job title", value: (c) => c.job_title },
      {
        id: "email",
        header: "Email",
        value: (c) => c.email,
        cell: (c) => <span className={t.secondary}>{c.email}</span>,
      },
      { id: "phone", header: "Phone", value: (c) => c.phone, mono: true },
      {
        id: "status",
        header: "Status",
        value: (c) => STATUS_STYLE[c.status].label,
        cell: (c) => <StatusBadge status={c.status} />,
      },
    ],
    [],
  );

  const segments = [
    { value: "all" as Filter, label: "All", count: all.length },
    ...STATUSES.map((st) => ({
      value: st as Filter,
      label: STATUS_STYLE[st].label,
      count: all.filter((c) => c.status === st).length,
    })),
  ];
  const noun =
    filter === "all" ? "contacts" : `${STATUS_STYLE[filter].label.toLowerCase()} contacts`;

  return (
    <>
      <PageHeader
        title="Contacts"
        line="The people you deal with: leads, qualified contacts and customers."
        actions={
          <Button
            onClick={() => actions.newContact(filter === "all" ? undefined : { status: filter })}
          >
            New contact +
          </Button>
        }
      />
      {isLoading ? (
        <Loading />
      ) : error ? (
        <LoadError error={error} />
      ) : (
        <DataTable
          rows={rows}
          columns={columns}
          initialSort={{ id: "name" }}
          noun={{ one: "contact", many: "contacts" }}
          rowHref={(c) => `/contacts/${c.id}`}
          onNew={() => actions.newContact(filter === "all" ? undefined : { status: filter })}
          onEdit={actions.editContact}
          onDelete={(c) => actions.deleteContact(c)}
          emptyLine={`No ${noun} here yet.`}
          searchLabel="Search contacts"
          toolbar={
            <SegmentedControl<Filter>
              label="Filter by status"
              value={filter}
              onChange={setFilter}
              segments={segments}
            />
          }
        />
      )}
    </>
  );
}
