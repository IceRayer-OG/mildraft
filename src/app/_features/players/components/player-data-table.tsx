"use client";

import { useState, useMemo } from "react";
import { useAppTable, createAppColumnHelper, appFeatures } from "~/hooks/table";
import { useSelector } from "@tanstack/react-store";
import { type Column, type RowData } from "@tanstack/react-table";

// UI Components
import {
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Search,
  X,
  MoreHorizontal,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "~/_components/ui/dropdown-menu";
import { Input } from "~/_components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/_components/ui/table";
import { Button } from "~/_components/ui/button";
import { Badge } from "~/_components/ui/badge";
import { cn } from "~/lib/utils";

// Shared Constants & Components
import {
  POSITIONS,
  TEAMS,
  TEAM_ABBREVIATIONS,
} from "~/app/_features/drafts/utils/constants";
import { TableFacetedFilter } from "~/_components/table/TableFacetedFilters";
import { PlayerLoadingDialog } from "./PlayerLoadingDialog";

// Types
import { type Players } from "../utils/players";

interface PlayerDataTableProps {
  data: Players[];
}

const columnHelper = createAppColumnHelper<Players>();

const SECONDARY_PLAYER_COLUMNS = new Set(["batsThrows"]);

function SortableHeader<TData extends RowData, TValue>({
  column,
  title,
}: {
  column: Column<typeof appFeatures, TData, TValue>;
  title: string;
}) {
  const isSorted = column.getIsSorted();
  return (
    <button
      type="button"
      onClick={column.getToggleSortingHandler()}
      className="flex items-center gap-1 font-semibold text-xs tracking-wider uppercase text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
    >
      <span>{title}</span>
      {isSorted === "asc" ? (
        <ArrowUp className="size-3.5 text-sky-500 dark:text-sky-400" />
      ) : isSorted === "desc" ? (
        <ArrowDown className="size-3.5 text-sky-500 dark:text-sky-400" />
      ) : (
        <ArrowUpDown className="size-3 text-muted-foreground/60 hover:text-foreground" />
      )}
    </button>
  );
}

export function PlayerDataTable({ data: initialData }: PlayerDataTableProps) {
  const [data] = useState(initialData);

  const playerColumns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("teamRank", {
          id: "teamRank",
          header: ({ column }) => (
            <SortableHeader column={column} title="Team Rank" />
          ),
          cell: ({ row }) => (
            <span className="font-semibold text-foreground pl-1">
              {row.getValue("teamRank") ?? "-"}
            </span>
          ),
          sortFn: "blankToBottom",
        }),
        columnHelper.accessor("playerName", {
          id: "playerName",
          header: ({ column }) => (
            <SortableHeader column={column} title="Player Name" />
          ),
          cell: ({ row }) => (
            <span className="font-medium text-foreground whitespace-nowrap">
              {row.getValue("playerName")}
            </span>
          ),
          filterFn: "includesString",
          sortFn: "text",
        }),
        columnHelper.accessor("position", {
          id: "position",
          header: () => (
            <span className="font-semibold text-xs tracking-wider uppercase text-muted-foreground">
              Position
            </span>
          ),
          filterFn: (row, id, value: string[]) => {
            const rowValue = row.getValue(id) as string[];
            if (!rowValue || !Array.isArray(rowValue)) return false;
            return value.some((val) => rowValue.includes(val));
          },
          cell: ({ row }) => {
            const positions = (row.getValue("position") as string[]) ?? [];
            return (
              <div className="flex flex-wrap gap-1">
                {positions.map((pos) => {
                  const isPitcher = pos === "RHP" || pos === "LHP";
                  const isCatcher = pos === "C";
                  const isOF = pos === "OF";
                  return (
                    <Badge
                      key={pos}
                      variant="outline"
                      className={cn(
                        "text-[10px] px-1.5 py-0 font-medium rounded border-0",
                        isPitcher
                          ? "bg-blue-500/20 text-blue-600 dark:text-blue-300"
                          : isCatcher
                            ? "bg-amber-500/20 text-amber-600 dark:text-amber-300"
                            : isOF
                              ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-300"
                              : "bg-purple-500/20 text-purple-600 dark:text-purple-300",
                      )}
                    >
                      {pos}
                    </Badge>
                  );
                })}
              </div>
            );
          },
        }),
        columnHelper.accessor("team", {
          id: "team",
          header: () => (
            <span className="font-semibold text-xs tracking-wider uppercase text-muted-foreground">
              Team
            </span>
          ),
          enableSorting: false,
          cell: ({ row }) => {
            const teamName = row.getValue("team") as string;
            const abbrev = TEAM_ABBREVIATIONS[teamName] ?? teamName;
            return (
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-xs px-1.5 py-0.5 rounded bg-accent/80 dark:bg-white/10 text-foreground dark:text-stone-200 border border-border/50 dark:border-white/10">
                  {abbrev}
                </span>
                <span
                  className="hidden xl:inline text-xs text-muted-foreground truncate max-w-[140px]"
                  title={teamName}
                >
                  {teamName}
                </span>
              </div>
            );
          },
        }),
        columnHelper.accessor(
          (row) => `${row.bats ?? "-"}/${row.throws ?? "-"}`,
          {
            id: "batsThrows",
            header: () => (
              <span className="font-semibold text-xs tracking-wider uppercase text-muted-foreground">
                B/T
              </span>
            ),
            enableSorting: false,
            cell: ({ row }) => (
              <span className="font-mono text-xs text-muted-foreground">
                {row.original.bats ?? "-"}/{row.original.throws ?? "-"}
              </span>
            ),
          },
        ),
        columnHelper.display({
          id: "actions",
          header: () => (
            <span className="font-semibold text-xs tracking-wider uppercase text-muted-foreground text-right block pr-2">
              Actions
            </span>
          ),
          cell: () => {
            return (
              <div className="flex items-center justify-end pr-1">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 p-0 text-muted-foreground hover:text-foreground hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                    >
                      <span className="sr-only">Open menu</span>
                      <MoreHorizontal className="size-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="end"
                    className="bg-slate-900 border-white/15 text-white"
                  >
                    <DropdownMenuItem className="hover:bg-white/10 cursor-pointer">
                      Add Player
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            );
          },
        }),
      ]),
    [],
  );

  const table = useAppTable({
    data,
    columns: playerColumns,
  });

  const columnFilters = useSelector(
    table.store,
    (state) => state.columnFilters ?? [],
  );
  const playerNameFilter =
    (table.getColumn("playerName")?.getFilterValue() as string) ?? "";
  const hasActiveFilters =
    columnFilters.length > 0 || playerNameFilter.trim().length > 0;
  const totalPlayers = initialData.length;
  const filteredPlayers = table.getFilteredRowModel().rows.length;

  return (
    <table.AppTable>
      <div className="space-y-3">
        {/* Toolbar & Filters */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3 bg-card/75 dark:bg-white/5 backdrop-blur-md rounded-lg border border-border/40 dark:border-white/10">
          <div className="flex flex-wrap flex-1 items-center gap-2">
            <div className="relative flex-1 min-w-[150px] sm:min-w-[200px] max-w-xs">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
              <Input
                placeholder="Search player name..."
                value={playerNameFilter}
                onChange={(event) =>
                  table
                    .getColumn("playerName")
                    ?.setFilterValue(event.target.value)
                }
                className="pl-9 pr-8 h-8 bg-background/80 dark:bg-black/40 border-border/60 dark:border-white/15 text-foreground placeholder:text-muted-foreground focus-visible:ring-sky-500 text-sm"
              />
              {playerNameFilter && (
                <button
                  type="button"
                  onClick={() =>
                    table.getColumn("playerName")?.setFilterValue("")
                  }
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                  title="Clear search"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            <TableFacetedFilter
              id="position"
              title="Position"
              options={POSITIONS}
            />
            <TableFacetedFilter
              id="team"
              title="Team"
              options={TEAMS}
            />

            {hasActiveFilters && (
              <Button
                variant="ghost"
                onClick={() => {
                  table.resetColumnFilters();
                  table.getColumn("playerName")?.setFilterValue("");
                }}
                className="h-8 px-2.5 text-xs text-rose-600 dark:text-rose-300 hover:text-rose-700 dark:hover:text-rose-200 hover:bg-rose-500/10 dark:hover:bg-rose-950/40 border border-rose-500/30 cursor-pointer"
              >
                <X className="mr-1 size-3.5" />
                Reset Filters
              </Button>
            )}
          </div>

          <div className="flex items-center gap-3 self-end sm:self-auto">
            <span className="px-2.5 py-1 rounded bg-background/80 dark:bg-black/40 border border-border/40 dark:border-white/10 font-medium text-xs text-muted-foreground">
              Showing{" "}
              <span className="text-foreground font-semibold">
                {filteredPlayers}
              </span>{" "}
              of {totalPlayers}
            </span>
            <PlayerLoadingDialog />
          </div>
        </div>

        {/* Table Container */}
        <div className="rounded-lg border border-border/40 dark:border-white/15 overflow-hidden bg-card/75 dark:bg-black/40 backdrop-blur-md shadow-xl">
          <div className="overflow-x-auto max-h-[65vh]">
            <Table className="w-full">
              <TableHeader className="sticky top-0 z-10 bg-card/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-border/40 dark:border-white/15">
                {table.getHeaderGroups().map((headerGroup) => (
                  <TableRow
                    key={headerGroup.id}
                    className="border-b border-border/40 dark:border-white/10 hover:bg-transparent"
                  >
                    {headerGroup.headers.map((header) => {
                      const isSecondary = SECONDARY_PLAYER_COLUMNS.has(header.column.id);
                      return (
                        <TableHead
                          key={header.id}
                          className={cn(
                            "h-10 px-3 py-2 text-muted-foreground",
                            isSecondary && "hidden sm:table-cell",
                          )}
                        >
                          {header.isPlaceholder ? null : (
                            <table.FlexRender header={header} />
                          )}
                        </TableHead>
                      );
                    })}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody className="divide-y divide-border/20 dark:divide-white/5">
                {table.getRowModel().rows?.length ? (
                  table.getRowModel().rows.map((row) => (
                    <TableRow
                      key={row.id}
                      className="hover:bg-accent/50 dark:hover:bg-white/5 border-border/20 dark:border-white/5 transition-colors"
                    >
                      {row.getVisibleCells().map((cell) => {
                        const isSecondary = SECONDARY_PLAYER_COLUMNS.has(cell.column.id);
                        return (
                          <TableCell
                            key={cell.id}
                            className={cn(
                              "px-3 py-2",
                              isSecondary && "hidden sm:table-cell",
                            )}
                          >
                            <table.FlexRender cell={cell} />
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell
                      colSpan={playerColumns.length}
                      className="h-28 text-center text-muted-foreground"
                    >
                      No players match the current filters.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </div>

        {/* Pagination */}
        <table.TablePagination />
      </div>
    </table.AppTable>
  );
}
