import { useMemo } from "react";
import { useActions } from "../components/Actions";
import { DataTable, tableStyles as t, type TableColumn } from "../components/DataTable";
import { PageHeader } from "../components/layout/PageHeader";
import { Button } from "../components/ui/Button";
import { LoadError, Loading } from "../components/ui/EmptyState";
import { useOrganizations } from "../api/organizations";
import { money, websiteHref } from "../lib/format";
import type { Organization } from "../lib/types";

export function Organizations() {
  const { data, error, isLoading } = useOrganizations();
  const actions = useActions();

  const columns = useMemo<TableColumn<Organization>[]>(
    () => [
      {
        id: "name",
        header: "Name",
        value: (o) => o.name,
        cell: (o) => <span className={t.primaryCell}>{o.name}</span>,
      },
      { id: "industry", header: "Industry", value: (o) => o.industry },
      {
        id: "website",
        header: "Website",
        value: (o) => o.website.replace(/^https?:\/\//i, ""),
        cell: (o) =>
          o.website ? (
            <a
              href={websiteHref(o.website)}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
            >
              {o.website.replace(/^https?:\/\//i, "")}
            </a>
          ) : null,
      },
      {
        id: "contacts",
        header: "Contacts",
        value: (o) => o.contact_count,
        align: "right",
        mono: true,
        searchable: false,
      },
      {
        id: "open_deals",
        header: "Open deals",
        value: (o) => o.open_deal_count,
        align: "right",
        mono: true,
        searchable: false,
      },
      {
        id: "open_value",
        header: "Open value",
        value: (o) => o.open_value,
        cell: (o) => money(o.open_value),
        align: "right",
        mono: true,
        searchable: false,
      },
    ],
    [],
  );

  return (
    <>
      <PageHeader
        title="Organizations"
        line="The companies you do business with."
        actions={<Button onClick={() => actions.newOrganization()}>New organization +</Button>}
      />
      {isLoading ? (
        <Loading />
      ) : error ? (
        <LoadError error={error} />
      ) : (
        <DataTable
          rows={data ?? []}
          columns={columns}
          initialSort={{ id: "name" }}
          noun={{ one: "organization", many: "organizations" }}
          rowHref={(o) => `/organizations/${o.id}`}
          onNew={() => actions.newOrganization()}
          onEdit={actions.editOrganization}
          onDelete={(o) => actions.deleteOrganization(o)}
          emptyLine="No organizations here yet."
          searchLabel="Search organizations"
        />
      )}
    </>
  );
}
