"use client";

import { useRouter, useSearchParams } from "next/navigation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/_components/ui/select";

export interface DraftOption {
  id: number;
  draftYear: number | null;
  status: string;
}

interface DraftYearSelectProps {
  drafts: DraftOption[];
  selectedDraftId: number;
}

export function DraftYearSelect({
  drafts,
  selectedDraftId,
}: DraftYearSelectProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const handleValueChange = (newDraftId: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("draftId", newDraftId);
    router.push(`/league?${params.toString()}`);
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "active":
      case "in_progress":
        return " (Active)";
      case "completed":
        return " (Completed)";
      case "setup":
        return " (Setup)";
      default:
        return "";
    }
  };

  return (
    <Select value={String(selectedDraftId)} onValueChange={handleValueChange}>
      <SelectTrigger className="w-[180px] sm:w-[220px] h-9 bg-background/80 dark:bg-black/40 border-border/60 dark:border-white/15 text-foreground text-xs sm:text-sm font-medium shadow-sm focus:ring-sky-500">
        <SelectValue placeholder="Select draft results" />
      </SelectTrigger>
      <SelectContent className="bg-popover border-border dark:border-white/15 text-popover-foreground">
        {drafts.map((draft) => {
          const year = draft.draftYear ?? draft.id;
          const statusBadge = getStatusLabel(draft.status);
          return (
            <SelectItem
              key={draft.id}
              value={String(draft.id)}
              className="text-xs sm:text-sm hover:bg-accent dark:hover:bg-white/10 cursor-pointer text-popover-foreground focus:bg-accent focus:text-accent-foreground"
            >
              {year} Draft{statusBadge}
            </SelectItem>
          );
        })}
      </SelectContent>
    </Select>
  );
}
