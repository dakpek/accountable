import {
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  createSortedRowModel,
  globalFilteringFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, Pencil, Search, Trash2 } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "react-router";
import { Button } from "./ui/Button";
import { EmptyState } from "./ui/EmptyState";
import { RowMenu } from "./ui/Menu";
import s from "./DataTable.module.css";

/** Shared table for Organizations, Contacts and Deals (R7 to R10). */

type Value = string | number | null | undefined;

export interface TableColumn<T> {
  id: string;
  header: string;
  /** The value used to sort and search: text as shown, including linked names. */
  value: (row: T) => Value;
  /** Sort by this instead of `value`, as for stages in pipeline order. */
  sortValue?: (row: T) => Value;
  cell?: (row: T) => ReactNode;
  align?: "right";
  mono?: boolean;
  /** Leave out of the search, as for numbers. */
  searchable?: boolean;
}

interface DataTableProps<T extends { id: number }> {
  rows: T[];
  columns: TableColumn<T>[];
  initialSort: { id: string; desc?: boolean };
  noun: { one: string; many: string };
  rowHref: (row: T) => string;
  onNew: () => void;
  onEdit: (row: T) => void;
  onDelete: (row: T) => void;
  toolbar?: ReactNode;
  emptyLine: string;
  searchLabel: string;
}

const features = tableFeatures({
  rowSortingFeature,
  columnFilteringFeature,
  globalFilteringFeature,
  sortedRowModel: createSortedRowModel(),
  filteredRowModel: createFilteredRowModel(),
});

function compare(a: Value, b: Value): number {
  const emptyA = a === null || a === undefined || a === "";
  const emptyB = b === null || b === undefined || b === "";
  if (emptyA || emptyB) return emptyA === emptyB ? 0 : emptyA ? 1 : -1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), undefined, { sensitivity: "base", numeric: true });
}

export function DataTable<T extends { id: number }>({
  rows,
  columns,
  initialSort,
  noun,
  rowHref,
  onNew,
  onEdit,
  onDelete,
  toolbar,
  emptyLine,
  searchLabel,
}: DataTableProps<T>) {
  const navigate = useNavigate();
  const [sorting, setSorting] = useState<SortingState>([
    { id: initialSort.id, desc: !!initialSort.desc },
  ]);
  const [search, setSearch] = useState("");

  const tableColumns = useMemo(() => {
    const helper = createColumnHelper<typeof features, T>();
    return helper.columns(
      columns.map((col) =>
        helper.accessor((row: T) => (col.sortValue ?? col.value)(row), {
          id: col.id,
          header: col.header,
          enableGlobalFilter: col.searchable !== false,
          sortFn: (a, b, id) => compare(a.getValue(id) as Value, b.getValue(id) as Value),
          sortUndefined: "last",
        }),
      ),
    );
  }, [columns]);

  const byId = useMemo(() => new Map(columns.map((c) => [c.id, c])), [columns]);

  const table = useTable({
    features,
    columns: tableColumns,
    data: rows,
    state: { sorting, globalFilter: search },
    onSortingChange: setSorting,
    onGlobalFilterChange: (updater) =>
      setSearch(typeof updater === "function" ? updater(search) : (updater ?? "")),
    enableSortingRemoval: false,
    sortDescFirst: false,
    getColumnCanGlobalFilter: (column) => byId.get(column.id)?.searchable !== false,
    globalFilterFn: (row, columnId, filterValue) => {
      const needle = String(filterValue ?? "")
        .trim()
        .toLowerCase();
      if (!needle) return true;
      const col = byId.get(columnId);
      const value = col ? col.value(row.original) : undefined;
      return value !== null && value !== undefined && String(value).toLowerCase().includes(needle);
    },
  });

  const visible = table.getRowModel().rows;
  const newButton = <Button onClick={onNew}>New {noun.one} +</Button>;

  return (
    <div>
      <div className={s.toolbar}>
        <label className={s.search}>
          <Search aria-hidden />
          <span className="visually-hidden">{searchLabel}</span>
          <input
            type="search"
            placeholder={searchLabel}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        {toolbar}
      </div>
      <div className={s.panel}>
        {rows.length === 0 ? (
          <EmptyState line={emptyLine} action={newButton} />
        ) : visible.length === 0 ? (
          <EmptyState
            line={`No ${noun.many} match "${search.trim()}".`}
            action={
              <div style={{ display: "flex", gap: 8 }}>
                <Button variant="quiet" onClick={() => setSearch("")}>
                  Clear search
                </Button>
                {newButton}
              </div>
            }
          />
        ) : (
          <table className={s.table}>
            <thead>
              {table.getHeaderGroups().map((group) => (
                <tr key={group.id}>
                  {group.headers.map((header) => {
                    const col = byId.get(header.column.id)!;
                    const sorted = header.column.getIsSorted();
                    return (
                      <th
                        key={header.id}
                        className={col.align === "right" ? s.right : undefined}
                        aria-sort={
                          sorted === "asc"
                            ? "ascending"
                            : sorted === "desc"
                              ? "descending"
                              : undefined
                        }
                      >
                        <button
                          type="button"
                          className={`${s.sortButton} ${sorted ? s.sorted : ""}`}
                          onClick={header.column.getToggleSortingHandler()}
                        >
                          {col.header}
                          {sorted === "asc" && <ArrowUp aria-label="sorted ascending" />}
                          {sorted === "desc" && <ArrowDown aria-label="sorted descending" />}
                        </button>
                      </th>
                    );
                  })}
                  <th className={s.menuCell}>
                    <span className="visually-hidden">Actions</span>
                  </th>
                </tr>
              ))}
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr key={row.id} onClick={() => navigate(rowHref(row.original))}>
                  {row.getAllCells().map((cell) => {
                    const col = byId.get(cell.column.id)!;
                    const classes = [
                      col.align === "right" ? s.right : "",
                      col.mono ? s.mono : "",
                    ].join(" ");
                    return (
                      <td key={cell.id} className={classes}>
                        {col.cell ? col.cell(row.original) : (col.value(row.original) ?? "")}
                      </td>
                    );
                  })}
                  <td className={s.menuCell}>
                    <RowMenu
                      label={`Actions for ${String(columns[0].value(row.original))}`}
                      items={[
                        {
                          label: "Edit",
                          icon: <Pencil aria-hidden />,
                          onSelect: () => onEdit(row.original),
                        },
                        {
                          label: "Delete",
                          icon: <Trash2 aria-hidden />,
                          danger: true,
                          onSelect: () => onDelete(row.original),
                        },
                      ]}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {rows.length > 0 && visible.length > 0 && (
          <div className={s.footer}>
            {search.trim()
              ? `${visible.length} of ${rows.length} ${rows.length === 1 ? noun.one : noun.many}`
              : `${rows.length} ${rows.length === 1 ? noun.one : noun.many}`}
          </div>
        )}
      </div>
    </div>
  );
}

export const tableStyles = s;
