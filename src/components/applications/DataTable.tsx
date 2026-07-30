"use client";

import { useState, useMemo } from "react";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import { FileText, Pencil, Trash2, ArrowUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusBadge } from "@/components/applications/StatusBadge";
import { EmptyState } from "@/components/applications/EmptyState";
import type { Application, ApplicationStatus } from "@/lib/validation";
interface DataTableProps {
  data: Application[];
  search: string;
  statusFilter: string;
  companyFilter: string[];
  includeArchived: boolean;
  onEdit: (app: Application) => void;
  onDelete: (id: string) => void;
  onStatusChange: (id: string, status: ApplicationStatus) => void;
  onNew: () => void;
  onFileClick: (appId: string, kind: "cv" | "cover_letter") => void;
}
export function DataTable({
  data,
  search,
  statusFilter,
  companyFilter,
  includeArchived,
  onEdit,
  onDelete,
  onStatusChange,
  onNew,
  onFileClick,
}: DataTableProps) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [deleting, setDeleting] = useState<string | null>(null);

  const filtered = useMemo(() => {
    let list = data;
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(
        (a) =>
          a.company.toLowerCase().includes(q) ||
          a.position_title.toLowerCase().includes(q),
      );
    }
    if (statusFilter && statusFilter !== "all") {
      list = list.filter((a) => a.status === statusFilter);
    }
    if (!includeArchived) {
      list = list.filter((a) => a.status !== "Archived");
    }
    if (companyFilter.length > 0) {
      list = list.filter((a) => companyFilter.includes(a.company));
    }
    return list;
  }, [data, search, statusFilter, companyFilter, includeArchived]);

  const columns = useMemo<ColumnDef<Application>[]>(
    () => [
      {
        accessorKey: "company",
        header: ({ column }) => (
          <button
            className="inline-flex items-center gap-1 text-[11px] font-mono font-medium uppercase tracking-wider text-muted-foreground hover:text-foreground"
            onClick={() => column.toggleSorting()}
          >
            Company
            <ArrowUpDown className="size-3" />
          </button>
        ),
        cell: ({ row }) => (
          <span className="font-medium">{row.getValue("company")}</span>
        ),
      },
      {
        accessorKey: "position_title",
        header: ({ column }) => (
          <button
            className="inline-flex items-center gap-1 text-[11px] font-mono font-medium uppercase tracking-wider text-muted-foreground hover:text-foreground"
            onClick={() => column.toggleSorting()}
          >
            Position
            <ArrowUpDown className="size-3" />
          </button>
        ),
        cell: ({ row }) => row.getValue("position_title"),
      },
      {
        accessorKey: "applied_date",
        header: ({ column }) => (
          <button
            className="inline-flex items-center gap-1 text-[11px] font-mono font-medium uppercase tracking-wider text-muted-foreground hover:text-foreground"
            onClick={() => column.toggleSorting()}
          >
            Date Applied
            <ArrowUpDown className="size-3" />
          </button>
        ),
        cell: ({ row }) => (
          <span className="font-mono text-[13px]">
            {row.getValue("applied_date")}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: ({ column }) => (
          <button
            className="inline-flex items-center gap-1 text-[11px] font-mono font-medium uppercase tracking-wider text-muted-foreground hover:text-foreground"
            onClick={() => column.toggleSorting()}
          >
            Status
            <ArrowUpDown className="size-3" />
          </button>
        ),
        cell: ({ row }) => (
          <StatusBadge
            value={row.getValue("status")}
            onChange={(next) => onStatusChange(row.original.id, next)}
          />
        ),
      },
      {
        id: "files",
        header: () => (
          <span className="text-[11px] font-mono font-medium uppercase tracking-wider text-muted-foreground">
            Files
          </span>
        ),
        cell: ({ row }) => {
          const app = row.original;
          return (
            <div className="flex gap-2">
              {app.cv_file_path && (
                <button
                  type="button"
                  className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                  onClick={() => onFileClick(app.id, "cv")}
                >
                  <FileText className="size-3.5" />
                  CV
                </button>
              )}
              {app.cover_letter_file_path && (
                <button
                  type="button"
                  className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                  onClick={() => onFileClick(app.id, "cover_letter")}
                >
                  <FileText className="size-3.5" />
                  CL
                </button>
              )}
            </div>
          );
        },
      },
      {
        id: "actions",
        header: () => (
          <span className="text-[11px] font-mono font-medium uppercase tracking-wider text-muted-foreground">
            Actions
          </span>
        ),
        cell: ({ row }) => (
          <div className="flex gap-1">
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => onEdit(row.original)}
              title="Edit"
              aria-label={`Edit ${row.original.company} application`}
            >
              <Pencil className="size-[15px]" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              className="text-destructive hover:bg-destructive/10"
              onClick={async () => {
                setDeleting(row.original.id);
                await onDelete(row.original.id);
                setDeleting(null);
              }}
              disabled={deleting === row.original.id}
              title="Delete"
              aria-label={`Delete ${row.original.company} application`}
            >
              <Trash2 className="size-[15px]" />
            </Button>
          </div>
        ),
      },
    ],
    [onEdit, onDelete, onStatusChange, onFileClick],
  );

  const table = useReactTable({
    data: filtered,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  if (data.length === 0) return <EmptyState onNew={onNew} />;

  return (
    <div className="overflow-auto rounded-xl border border-border bg-card">
      <Table>
        <TableHeader>
          {table.getHeaderGroups().map((hg) => (
            <TableRow key={hg.id}>
              {hg.headers.map((h) => (
                <TableHead key={h.id} className="py-3">
                  {h.isPlaceholder
                    ? null
                    : typeof h.column.columnDef.header === "function"
                      ? h.column.columnDef.header(h.getContext())
                      : h.column.columnDef.header}
                </TableHead>
              ))}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {filtered.length === 0 ? (
            <TableRow>
              <TableCell colSpan={columns.length} className="py-12 text-center text-muted-foreground">
                No applications match your search.
              </TableCell>
            </TableRow>
          ) : (
            table.getRowModel().rows.map((row) => (
              <TableRow key={row.id}>
                {row.getVisibleCells().map((cell) => (
                  <TableCell key={cell.id} className="py-3">
                    {typeof cell.column.columnDef.cell === "function"
                      ? cell.column.columnDef.cell(cell.getContext())
                      : cell.getValue()}
                  </TableCell>
                ))}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
