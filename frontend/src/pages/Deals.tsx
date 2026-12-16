import { useMemo } from "react";
import { Link } from "react-router";
import { useActions } from "../components/Actions";
import { DataTable, tableStyles as t, type TableColumn } from "../components/DataTable";
import { PageHeader } from "../components/layout/PageHeader";
import { LateBadge, StageBadge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { LoadError, Loading } from "../components/ui/EmptyState";
import { useDeals } from "../api/deals";
import { isLate, todayIso } from "../lib/dates";
import { formatDate, money, percent } from "../lib/format";
import { expectedRevenue } from "../lib/pipeline";
import { STAGE_STYLE, STAGES } from "../lib/stages";
import type { Deal } from "../lib/types";
import p from "./pages.module.css";

export function Deals() {
  const { data, error, isLoading } = useDeals();
  const actions = useActions();
  const today = todayIso();

  const columns = useMemo<TableColumn<Deal>[]>(
    () => [
      {
        id: "name",
        header: "Name",
        value: (d) => d.name,
        cell: (d) => <span className={t.primaryCell}>{d.name}</span>,
      },
      {
        id: "organization",
        header: "Organization",
        value: (d) => d.organization_name,
        cell: (d) => (
          <Link to={`/organizations/${d.organization_id}`} onClick={(e) => e.stopPropagation()}>
            {d.organization_name}
          </Link>
        ),
      },
      {
        id: "contact",
        header: "Main contact",
        value: (d) => d.contact_name,
        cell: (d) =>
          d.contact_id ? (
            <Link to={`/contacts/${d.contact_id}`} onClick={(e) => e.stopPropagation()}>
              {d.contact_name}
            </Link>
          ) : null,
      },
      {
        id: "stage",
        header: "Stage",
        value: (d) => STAGE_STYLE[d.stage].label,
        sortValue: (d) => STAGES.indexOf(d.stage),
        cell: (d) => <StageBadge stage={d.stage} />,
      },
      {
        id: "value",
        header: "Value",
        value: (d) => d.value,
        cell: (d) => money(d.value),
        align: "right",
        mono: true,
        searchable: false,
      },
      {
        id: "probability",
        header: "Probability",
        value: (d) => d.probability,
        cell: (d) => percent(d.probability),
        align: "right",
        mono: true,
        searchable: false,
      },
      {
        id: "expected",
        header: "Expected revenue",
        value: (d) => expectedRevenue(d),
        cell: (d) => money(expectedRevenue(d)),
        align: "right",
        mono: true,
        searchable: false,
      },
      {
        id: "close_date",
        header: "Close date",
        value: (d) => d.close_date,
        cell: (d) =>
          isLate(d, today) ? (
            <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>
              <span className={p.lateDate}>{formatDate(d.close_date)}</span>
              <LateBadge />
            </span>
          ) : (
            formatDate(d.close_date)
          ),
        mono: true,
        searchable: false,
      },
    ],
    [today],
  );

  return (
    <>
      <PageHeader
        title="Deals"
        line="Every sale in progress, won or lost."
        actions={<Button onClick={() => actions.newDeal()}>New deal +</Button>}
      />
      {isLoading ? (
        <Loading />
      ) : error ? (
        <LoadError error={error} />
      ) : (
        <DataTable
          rows={data ?? []}
          columns={columns}
          initialSort={{ id: "close_date" }}
          noun={{ one: "deal", many: "deals" }}
          rowHref={(d) => `/deals/${d.id}`}
          onNew={() => actions.newDeal()}
          onEdit={actions.editDeal}
          onDelete={(d) => actions.deleteDeal(d)}
          emptyLine="No deals here yet."
          searchLabel="Search deals"
        />
      )}
    </>
  );
}
