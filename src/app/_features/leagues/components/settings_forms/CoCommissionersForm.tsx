"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "~/_components/ui/button";
import { Checkbox } from "~/_components/ui/checkbox";
import { Label } from "~/_components/ui/label";
import { ScrollArea } from "~/_components/ui/scroll-area";
import { updateLeagueCoCommissionersAction } from "../../actions/leagueActions";
import {
  type LeagueCoCommissionerData,
  type LeagueData,
} from "../../utils/settings";

export function CoCommissionersForm({
  coCommissionersData,
  leagueData,
}: {
  coCommissionersData: LeagueCoCommissionerData;
  leagueData: LeagueData;
}) {
  const [selectedIds, setSelectedIds] = useState<string[]>(
    coCommissionersData.coCommissioners,
  );
  const [isPending, startTransition] = useTransition();

  const toggleOwner = (ownerId: string, checked: boolean) => {
    setSelectedIds((prev) =>
      checked
        ? Array.from(new Set([...prev, ownerId]))
        : prev.filter((id) => id !== ownerId),
    );
  };

  const handleSave = () => {
    startTransition(async () => {
      const result = await updateLeagueCoCommissionersAction(
        leagueData,
        selectedIds,
      );
      if (result.status === "success") {
        setSelectedIds(result.data);
        toast.success(result.message);
      } else {
        toast.error(result.message);
      }
    });
  };

  return (
    <div className="flex flex-col gap-3 p-4 pt-3">
      <div className="flex items-center justify-between">
        <div>
          <Label className="text-sm font-medium">Co-Commissioners</Label>
          <p className="text-xs text-muted-foreground">
            Select one or more team owners to grant commissioner access.
          </p>
        </div>
        <span className="text-xs text-muted-foreground">
          {selectedIds.length} selected
        </span>
      </div>

      {coCommissionersData.candidates.length === 0 ? (
        <p className="text-xs text-muted-foreground py-2">
          No other claimed team owners available.
        </p>
      ) : (
        <ScrollArea className="max-h-40 rounded-md border p-2">
          <div className="flex flex-col gap-2">
            {coCommissionersData.candidates.map((candidate) => {
              const checkboxId = `co-comm-${candidate.teamId}`;
              const isChecked = selectedIds.includes(candidate.ownerId);

              return (
                <label
                  key={candidate.teamId}
                  htmlFor={checkboxId}
                  className="flex items-center gap-2.5 rounded px-1.5 py-1 text-sm hover:bg-accent/50 cursor-pointer"
                >
                  <Checkbox
                    id={checkboxId}
                    checked={isChecked}
                    onCheckedChange={(checked) =>
                      toggleOwner(candidate.ownerId, checked === true)
                    }
                  />
                  <span className="truncate">{candidate.teamName}</span>
                </label>
              );
            })}
          </div>
        </ScrollArea>
      )}

      <div className="flex justify-end">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleSave}
          disabled={isPending}
        >
          {isPending ? "Saving..." : "Save Co-Commissioners"}
        </Button>
      </div>
    </div>
  );
}
