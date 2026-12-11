import {
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  rowSortingFeature,
  sortFn_basic,
  sortFn_text,
  tableFeatures,
  useTable,
  type ColumnDef,
  type RowData,
  type SortingState,
} from "@tanstack/react-table";
import type { ReactNode } from "react";

// Every table searches across its text columns and sorts by clicking a heading.
export const features = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  filteredRowModel: createFilteredRowModel(),
  filterFns: { includesString: filterFn_includesString },
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { text: sortFn_text, basic: sortFn_basic },
});

export type Features = typeof features;

export const columnHelper = <T extends RowData>() => createColumnHelper<Features, T>();

/** Right-aligned columns hold numbers. */
export interface ColumnMeta {
  numeric?: boolean;
}

export function DataTable<T extends { id: number }>({
  label,
  data,
  columns,
  searchable,
  initialSort,
  search,
  onSearch,
  onRowClick,
  empty,
}: {
  label: string;
  data: T[];
  columns: ColumnDef<Features, T, any>[];
  /** Column ids that the search box looks in. */
  searchable: string[];
  initialSort: SortingState;
  search: string;
  onSearch: (text: string) => void;
  onRowClick: (row: T) => void;
  empty: ReactNode;
}) {
  const table = useTable({
    features,
    columns,
    data,
    getRowId: (row) => String(row.id),
    initialState: { sorting: initialSort },
    state: { globalFilter: search },
    onGlobalFilterChange: (updater) =>
      onSearch(typeof updater === "function" ? updater(search) : updater),
    globalFilterFn: "includesString",
    getColumnCanGlobalFilter: (column) => searchable.includes(column.id),
    enableSortingRemoval: false,
  });

  const rows = table.getRowModel().rows;

  return (
    <>
      <table className="data-table" aria-label={label}>
        <thead>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => {
                const meta = header.column.columnDef.meta as ColumnMeta | undefined;
                const sorted = header.column.getIsSorted();
                return (
                  <th
                    key={header.id}
                    className={meta?.numeric ? "num" : undefined}
                    aria-sort={
                      sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined
                    }
                  >
                    {header.isPlaceholder ? null : header.column.getCanSort() ? (
                      <button type="button" onClick={header.column.getToggleSortingHandler()}>
                        <table.FlexRender header={header} />
                        <span className="sort-mark" aria-hidden="true">
                          {sorted === "asc" ? "▲" : sorted === "desc" ? "▼" : ""}
                        </span>
                      </button>
                    ) : (
                      <table.FlexRender header={header} />
                    )}
                  </th>
                );
              })}
            </tr>
          ))}
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} onClick={() => onRowClick(row.original)}>
              {row.getAllCells().map((cell) => {
                const meta = cell.column.columnDef.meta as ColumnMeta | undefined;
                return (
                  <td
                    key={cell.id}
                    className={
                      cell.column.id === "actions" ? "row-actions" : meta?.numeric ? "num" : undefined
                    }
                  >
                    <table.FlexRender cell={cell} />
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && <div className="empty">{data.length === 0 ? empty : "Nothing matches your search."}</div>}
    </>
  );
}

/** Edit and Delete buttons for a row. They don't open the record. */
export function RowActions({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) {
  return (
    <span onClick={(e) => e.stopPropagation()}>
      <button type="button" className="link-btn" onClick={onEdit}>
        Edit
      </button>
      <button type="button" className="link-btn danger" onClick={onDelete}>
        Delete
      </button>
    </span>
  );
}
