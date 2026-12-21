"use client";

import { ScrollArea, ScrollBar } from "~/_components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/_components/ui/select";
import { Button } from "~/_components/ui/button";
import { CheckCircle2, Clock, Trash2 } from "lucide-react";

import { type QueueDraftPick } from "../utils/draft";
import { type Team } from "~/app/_features/team/utils/team";

export default function DraftOrderList({
  draftOrderList,
  leagueTeams = [],
  isCompleted = false,
  canDeletePicks = false,
  onTradePick,
  onDeletePick,
  isBusy = false,
}: {
  draftOrderList: QueueDraftPick[];
  leagueTeams?: Team[];
  isCompleted?: boolean;
  canDeletePicks?: boolean;
  onTradePick?: (pickId: number, newTeamId: number) => void;
  onDeletePick?: (pickId: number) => void;
  isBusy?: boolean;
}) {
  const draftPicks = draftOrderList;

  if (!draftPicks || draftPicks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center text-sm gap-2">
        {isCompleted ? (
          <>
            <CheckCircle2 className="size-6 text-emerald-400" />
            <p className="text-stone-300 font-medium">
              The draft has completed.
            </p>
            <p className="text-xs text-stone-400">
              All draft picks have been recorded.
            </p>
          </>
        ) : (
          <>
            <Clock className="size-6 text-amber-400" />
            <p className="text-stone-300 font-medium">
              Draft picks have not been created.
            </p>
            <p className="text-xs text-stone-400">
              Set the draft order and generate picks to begin.
            </p>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="flex grow overflow-hidden">
      <ScrollArea className="w-full whitespace-nowrap overflow-y-auto">
        <ul className="flex grow flex-col gap-2 p-1">
          {draftPicks.map((draftPick) => {
            const isTraded =
              draftPick.originalTeam &&
              draftPick.originalTeam.id !== draftPick.team.id;
            const canTrade =
              !isCompleted &&
              draftPick.draft_pick.status === "pending" &&
              Boolean(onTradePick) &&
              leagueTeams.length > 0;

            return (
              <li
                key={draftPick.draft_pick.id}
                className="flex items-center justify-between gap-2 p-2 rounded-md bg-accent/40 dark:bg-white/5 border border-border/50 dark:border-white/10"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-semibold text-xs px-2 py-0.5 rounded bg-sky-500/20 text-sky-600 dark:text-sky-300 border border-sky-500/30 shrink-0">
                    #{draftPick.draft_pick.pickNumber}
                  </span>
                  {draftPick.draft_pick.round != null && (
                    <span className="text-[11px] font-mono text-muted-foreground shrink-0">
                      R{draftPick.draft_pick.round}
                    </span>
                  )}
                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-medium text-foreground truncate">
                        {draftPick.team.name}
                      </p>
                      {draftPick.team.autoDraftEnabled && (
                        <span
                          title="Auto-Draft Enabled"
                          className="text-amber-600 dark:text-amber-400 text-xs font-semibold px-1.5 py-0.5 rounded bg-amber-400/10 border border-amber-400/20 shrink-0"
                        >
                          ⚡ Auto
                        </span>
                      )}
                    </div>
                    {isTraded && draftPick.originalTeam && (
                      <span className="text-[11px] text-sky-600 dark:text-sky-400">
                        via {draftPick.originalTeam.abbreviation ?? draftPick.originalTeam.name}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {canTrade && (
                    <Select
                      value={String(draftPick.team.id)}
                      disabled={isBusy}
                      onValueChange={(value) => {
                        const newTeamId = Number(value);
                        if (newTeamId && newTeamId !== draftPick.team.id) {
                          onTradePick?.(draftPick.draft_pick.id, newTeamId);
                        }
                      }}
                    >
                      <SelectTrigger className="h-7 w-[130px] text-xs bg-background/80 dark:bg-black/40 border-border/60 dark:border-white/15">
                        <SelectValue placeholder="Trade to..." />
                      </SelectTrigger>
                      <SelectContent>
                        {leagueTeams.map((team) => (
                          <SelectItem key={team.id} value={String(team.id)}>
                            {team.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}

                  {canDeletePicks &&
                    draftPick.draft_pick.status === "pending" &&
                    onDeletePick && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={isBusy}
                        onClick={() => onDeletePick(draftPick.draft_pick.id)}
                        className="h-7 w-7 text-muted-foreground hover:text-destructive cursor-pointer"
                        title="Remove pick"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    )}
                </div>
              </li>
            );
          })}
        </ul>
        <ScrollBar orientation="vertical" />
      </ScrollArea>
    </div>
  );
}
