"use client";

import { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  LucideSettings,
  Plus,
  Shuffle,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "~/_components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "~/_components/ui/dialog";
import { Input } from "~/_components/ui/input";
import { Label } from "~/_components/ui/label";
import { ScrollArea, ScrollBar } from "~/_components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/_components/ui/select";

import DraftOrderList from "./DraftOrderList";
import {
  buildStagedDraftPicks,
  type DraftOrderEntry,
  type QueueDraftPick,
  type StagedDraftPick,
} from "../utils/draft";
import { type Team } from "~/app/_features/team/utils/team";
import {
  addNewDraftPickAction,
  createDraftPicksAction,
  deleteDraftPickAction,
  saveDraftOrderAction,
  tradeDraftPickAction,
} from "../actions/draftActions";

type OrderSlotDraft = {
  teamId: number;
  teamName: string;
  pickCount: string; // empty string = use defaultRounds
};

type DialogStep = "order" | "preview" | "picks";

function initOrderSlots(
  savedDraftOrder: DraftOrderEntry[],
  leagueTeams: Team[],
): OrderSlotDraft[] {
  if (savedDraftOrder.length > 0) {
    const savedTeamIds = new Set(savedDraftOrder.map((o) => o.teamId));
    const ordered: OrderSlotDraft[] = savedDraftOrder.map((entry) => ({
      teamId: entry.teamId,
      teamName: entry.teamName,
      pickCount: entry.pickCount != null ? String(entry.pickCount) : "",
    }));
    // Append any newly added league teams not yet in savedDraftOrder
    for (const team of leagueTeams) {
      if (!savedTeamIds.has(team.id)) {
        ordered.push({
          teamId: team.id,
          teamName: team.name,
          pickCount: "",
        });
      }
    }
    return ordered;
  }

  return leagueTeams.map((team) => ({
    teamId: team.id,
    teamName: team.name,
    pickCount: "",
  }));
}

export function DraftOrderDialog({
  draftOrderList,
  savedDraftOrder = [],
  leagueTeams,
  draftId,
  draftStatus = "setup",
  snakeDraft = false,
  isCompleted = false,
}: {
  draftOrderList: QueueDraftPick[];
  savedDraftOrder?: DraftOrderEntry[];
  leagueTeams: Team[];
  draftId?: number;
  draftStatus?: string;
  snakeDraft?: boolean;
  isCompleted?: boolean;
}) {
  const isSetup = draftStatus === "setup" && !isCompleted;
  const hasExistingPicks = draftOrderList.length > 0;

  const [step, setStep] = useState<DialogStep>(
    hasExistingPicks ? "picks" : "order",
  );
  const [orderSlots, setOrderSlots] = useState<OrderSlotDraft[]>(() =>
    initOrderSlots(savedDraftOrder, leagueTeams),
  );
  const [defaultRounds, setDefaultRounds] = useState<number>(5);
  const [stagedPicks, setStagedPicks] = useState<StagedDraftPick[]>([]);
  const [selectedTeam, setSelectedTeam] = useState("");
  const [extraPickTeamId, setExtraPickTeamId] = useState<string>("");
  const [isBusy, setIsBusy] = useState(false);

  const teamMap = useMemo(
    () => new Map(leagueTeams.map((t) => [t.id, t])),
    [leagueTeams],
  );

  const buildOrderPayload = () =>
    orderSlots.map((slot, index) => {
      const parsedCount =
        slot.pickCount.trim() === "" ? null : Number(slot.pickCount);
      return {
        teamId: slot.teamId,
        slotNumber: index + 1,
        pickCount:
          parsedCount != null && Number.isFinite(parsedCount) && parsedCount >= 0
            ? parsedCount
            : null,
      };
    });

  const handleMoveSlot = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= orderSlots.length) return;
    setOrderSlots((prev) => {
      const next = [...prev];
      const temp = next[index]!;
      next[index] = next[target]!;
      next[target] = temp;
      return next;
    });
  };

  const handleRandomizeOrder = () => {
    setOrderSlots((prev) => {
      const next = [...prev];
      for (let i = next.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const temp = next[i]!;
        next[i] = next[j]!;
        next[j] = temp;
      }
      return next;
    });
  };

  const handleSaveOrder = async () => {
    setIsBusy(true);
    try {
      await saveDraftOrderAction(buildOrderPayload(), draftId);
      toast.success("Draft order saved");
    } catch (error) {
      console.error(error);
      toast.error("Failed to save draft order");
    } finally {
      setIsBusy(false);
    }
  };

  const handlePreviewPicks = async () => {
    if (defaultRounds < 1 || defaultRounds > 50) {
      toast.error("Rounds must be between 1 and 50");
      return;
    }
    setIsBusy(true);
    try {
      const payload = buildOrderPayload();
      await saveDraftOrderAction(payload, draftId);
      const generated = buildStagedDraftPicks({
        slots: payload,
        defaultRounds,
        snakeDraft,
      });
      setStagedPicks(generated);
      setStep("preview");
    } catch (error) {
      console.error(error);
      toast.error("Failed to save draft order");
    } finally {
      setIsBusy(false);
    }
  };

  const handleStageTrade = (pickNumber: number, newTeamId: number) => {
    setStagedPicks((prev) =>
      prev.map((p) =>
        p.pickNumber === pickNumber ? { ...p, teamId: newTeamId } : p,
      ),
    );
  };

  const handleRemoveStagedPick = (pickNumber: number) => {
    setStagedPicks((prev) =>
      prev
        .filter((p) => p.pickNumber !== pickNumber)
        .map((p, idx) => ({ ...p, pickNumber: idx + 1 })),
    );
  };

  const handleAddStagedPick = () => {
    const teamId = Number(extraPickTeamId);
    if (!teamId) {
      toast.error("Select a team for the extra pick");
      return;
    }
    setStagedPicks((prev) => [
      ...prev,
      {
        pickNumber: prev.length + 1,
        round: null,
        teamId,
        originalTeamId: teamId,
      },
    ]);
    setExtraPickTeamId("");
  };

  const handleCreatePicks = async () => {
    if (stagedPicks.length === 0) {
      toast.error("No picks to create");
      return;
    }
    setIsBusy(true);
    try {
      await createDraftPicksAction(stagedPicks, draftId);
      toast.success(`Created ${stagedPicks.length} draft picks`);
      setStep("picks");
    } catch (error) {
      console.error(error);
      toast.error("Failed to create draft picks");
    } finally {
      setIsBusy(false);
    }
  };

  const handleAddNewPick = async (teamName: string) => {
    setIsBusy(true);
    try {
      const pickAdded = await addNewDraftPickAction(teamName, draftId);
      toast.success(`Pick Added for ${pickAdded}`);
      setSelectedTeam("");
    } catch (error) {
      console.error(error);
      toast.error("Failed to add pick");
    } finally {
      setIsBusy(false);
    }
  };

  const handleTradeCommittedPick = async (pickId: number, newTeamId: number) => {
    setIsBusy(true);
    try {
      const teamName = await tradeDraftPickAction(pickId, newTeamId, draftId);
      toast.success(`Pick traded to ${teamName}`);
    } catch (error) {
      console.error(error);
      toast.error("Failed to trade pick");
    } finally {
      setIsBusy(false);
    }
  };

  const handleDeleteCommittedPick = async (pickId: number) => {
    setIsBusy(true);
    try {
      await deleteDraftPickAction(pickId, draftId);
      toast.success("Pick removed");
    } catch (error) {
      console.error(error);
      toast.error("Failed to remove pick");
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <Dialog
      modal={true}
      onOpenChange={(open) => {
        if (open) {
          setOrderSlots(initOrderSlots(savedDraftOrder, leagueTeams));
          setStep(draftOrderList.length > 0 ? "picks" : "order");
        }
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="hover:bg-black/5 dark:hover:bg-white/10 text-muted-foreground hover:text-foreground cursor-pointer"
        >
          <LucideSettings className="size-4" />
        </Button>
      </DialogTrigger>

      <DialogContent className="max-w-lg max-h-[85vh] bg-card dark:bg-slate-950 border border-border dark:border-white/15 text-card-foreground dark:text-white shadow-2xl">
        <DialogHeader>
          <DialogTitle className="text-center text-lg font-bold text-foreground">
            {step === "order" && "Step 1: Set Draft Order"}
            {step === "preview" && "Step 2: Preview & Trade Picks"}
            {step === "picks" && `Draft Picks ${isCompleted ? "(Completed)" : ""}`}
          </DialogTitle>
          <DialogDescription className="text-center text-muted-foreground text-xs">
            {step === "order" &&
              `Arrange team order and per-team pick counts (${snakeDraft ? "Snake" : "Linear"}).`}
            {step === "preview" &&
              "Review generated picks, assign traded picks, or adjust slots before creating."}
            {step === "picks" &&
              (isCompleted
                ? "The active draft has completed. Draft order is finalized."
                : "Manage committed draft picks and trades.")}
          </DialogDescription>
        </DialogHeader>

        {step === "order" && isSetup && (
          <>
            <div className="flex items-center justify-between gap-3 px-1">
              <div className="flex items-center gap-2">
                <Label htmlFor="default-rounds" className="text-xs whitespace-nowrap">
                  Default Rounds
                </Label>
                <Input
                  id="default-rounds"
                  type="number"
                  min={1}
                  max={50}
                  value={defaultRounds}
                  onChange={(e) => setDefaultRounds(Number(e.target.value) || 1)}
                  className="h-8 w-20 text-xs"
                />
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleRandomizeOrder}
                disabled={isBusy}
                className="h-8 text-xs gap-1.5 cursor-pointer"
              >
                <Shuffle className="size-3.5" />
                Randomize
              </Button>
            </div>

            <ScrollArea className="h-72">
              <ul className="flex flex-col gap-1.5 p-1">
                {orderSlots.map((slot, index) => (
                  <li
                    key={slot.teamId}
                    className="flex items-center justify-between gap-2 p-2 rounded-md bg-accent/40 dark:bg-white/5 border border-border/50 dark:border-white/10"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-xs font-semibold w-6 text-center text-sky-600 dark:text-sky-300">
                        #{index + 1}
                      </span>
                      <span className="text-sm font-medium truncate">
                        {slot.teamName}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <Input
                        type="number"
                        min={0}
                        max={50}
                        placeholder={`${defaultRounds}`}
                        title="Custom pick count for this team (optional)"
                        value={slot.pickCount}
                        onChange={(e) => {
                          const val = e.target.value;
                          setOrderSlots((prev) =>
                            prev.map((item, i) =>
                              i === index ? { ...item, pickCount: val } : item,
                            ),
                          );
                        }}
                        className="h-7 w-16 text-xs text-center"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={index === 0 || isBusy}
                        onClick={() => handleMoveSlot(index, -1)}
                        className="h-7 w-7 cursor-pointer"
                      >
                        <ArrowUp className="size-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={index === orderSlots.length - 1 || isBusy}
                        onClick={() => handleMoveSlot(index, 1)}
                        className="h-7 w-7 cursor-pointer"
                      >
                        <ArrowDown className="size-3.5" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
              <ScrollBar orientation="vertical" />
            </ScrollArea>

            <DialogFooter className="gap-2 sm:justify-between">
              {hasExistingPicks ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setStep("picks")}
                  disabled={isBusy}
                  className="cursor-pointer"
                >
                  Cancel
                </Button>
              ) : (
                <div />
              )}
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleSaveOrder}
                  disabled={isBusy}
                  className="cursor-pointer"
                >
                  Save Order
                </Button>
                <Button
                  type="button"
                  onClick={handlePreviewPicks}
                  disabled={isBusy}
                  className="bg-sky-600 hover:bg-sky-500 text-white cursor-pointer"
                >
                  Preview Picks
                </Button>
              </div>
            </DialogFooter>
          </>
        )}

        {step === "preview" && isSetup && (
          <>
            <ScrollArea className="h-72">
              <ul className="flex flex-col gap-1.5 p-1">
                {stagedPicks.map((pick) => {
                  const origTeam = teamMap.get(pick.originalTeamId);
                  const isTraded = pick.teamId !== pick.originalTeamId;
                  return (
                    <li
                      key={pick.pickNumber}
                      className="flex items-center justify-between gap-2 p-2 rounded-md bg-accent/40 dark:bg-white/5 border border-border/50 dark:border-white/10"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-semibold text-xs px-2 py-0.5 rounded bg-sky-500/20 text-sky-600 dark:text-sky-300 border border-sky-500/30">
                          #{pick.pickNumber}
                        </span>
                        {pick.round != null && (
                          <span className="text-[11px] font-mono text-muted-foreground">
                            R{pick.round}
                          </span>
                        )}
                        {isTraded && origTeam && (
                          <span className="text-[11px] text-sky-600 dark:text-sky-400 truncate">
                            via {origTeam.abbreviation ?? origTeam.name}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <Select
                          value={String(pick.teamId)}
                          onValueChange={(val) =>
                            handleStageTrade(pick.pickNumber, Number(val))
                          }
                        >
                          <SelectTrigger className="h-7 w-[140px] text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {leagueTeams.map((team) => (
                              <SelectItem key={team.id} value={String(team.id)}>
                                {team.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleRemoveStagedPick(pick.pickNumber)}
                          className="h-7 w-7 text-muted-foreground hover:text-destructive cursor-pointer"
                          title="Remove pick"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
              <ScrollBar orientation="vertical" />
            </ScrollArea>

            <div className="flex items-center gap-2">
              <Select
                value={extraPickTeamId}
                onValueChange={setExtraPickTeamId}
              >
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Add extra/compensatory pick..." />
                </SelectTrigger>
                <SelectContent>
                  {leagueTeams.map((team) => (
                    <SelectItem key={team.id} value={String(team.id)}>
                      {team.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddStagedPick}
                className="h-8 text-xs gap-1 shrink-0 cursor-pointer"
              >
                <Plus className="size-3.5" />
                Add
              </Button>
            </div>

            <DialogFooter className="gap-2 sm:justify-between">
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep("order")}
                disabled={isBusy}
                className="cursor-pointer"
              >
                Back to Order
              </Button>
              <Button
                type="button"
                onClick={handleCreatePicks}
                disabled={isBusy}
                className="bg-sky-600 hover:bg-sky-500 text-white cursor-pointer"
              >
                Create {stagedPicks.length} Picks
              </Button>
            </DialogFooter>
          </>
        )}

        {step === "picks" && (
          <>
            <ScrollArea className="h-75 overflow-y-hidden">
              <DraftOrderList
                draftOrderList={draftOrderList}
                leagueTeams={leagueTeams}
                isCompleted={isCompleted}
                canDeletePicks={isSetup}
                onTradePick={handleTradeCommittedPick}
                onDeletePick={handleDeleteCommittedPick}
                isBusy={isBusy}
              />
              <ScrollBar orientation="vertical" />
            </ScrollArea>
            {!isCompleted && (
              <DialogFooter className="flex-col sm:flex-row gap-2 sm:justify-between">
                {isSetup && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setStep("order")}
                    disabled={isBusy}
                    className="cursor-pointer"
                  >
                    Edit Order / Regenerate
                  </Button>
                )}
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <Select
                    value={selectedTeam}
                    onValueChange={(value) => setSelectedTeam(value)}
                  >
                    <SelectTrigger className="bg-background/80 dark:bg-black/40 border-border/60 dark:border-white/15 text-foreground">
                      <SelectValue placeholder="Select team to add" />
                    </SelectTrigger>
                    <SelectContent className="bg-popover border-border dark:border-white/15 text-popover-foreground">
                      {leagueTeams.map((leagueTeam) => (
                        <SelectItem
                          key={leagueTeam.id}
                          value={leagueTeam.name}
                          className="hover:bg-accent dark:hover:bg-white/10 cursor-pointer"
                        >
                          {leagueTeam.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    variant="default"
                    disabled={isBusy}
                    onClick={() => {
                      if (!selectedTeam) {
                        toast.error("Please select a team");
                        return;
                      }
                      handleAddNewPick(selectedTeam).catch(console.error);
                    }}
                    className="bg-sky-600 hover:bg-sky-500 text-white cursor-pointer shrink-0"
                  >
                    Add Pick
                  </Button>
                </div>
              </DialogFooter>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
