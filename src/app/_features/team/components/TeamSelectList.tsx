"use client";

import { useRouter } from "next/navigation";

import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "~/_components/ui/select";

import { type Team } from "../utils/team";

export function TeamSelectList({
  teams,
  currentTeamId,
  myTeamId,
}: {
  teams: Team[];
  currentTeamId?: number;
  myTeamId?: number;
}) {
  const router = useRouter();

  return (
    <Select
      value={currentTeamId !== undefined ? String(currentTeamId) : ""}
      onValueChange={(value) => {
        router.push(`/league/team/${value}`);
      }}
    >
      <SelectTrigger className="w-[200px] sm:w-[240px] bg-background/80 dark:bg-black/40 border-border/60 dark:border-white/15">
        <SelectValue placeholder="Select a team" />
      </SelectTrigger>
      <SelectContent>
        {teams.map((leagueTeam) => (
          <SelectItem key={leagueTeam.id} value={String(leagueTeam.id)}>
            {leagueTeam.name}
            {myTeamId === leagueTeam.id ? " (My Team)" : ""}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
