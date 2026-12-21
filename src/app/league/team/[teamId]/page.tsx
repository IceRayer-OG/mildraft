import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@clerk/nextjs/server";

import { Avatar, AvatarFallback } from "~/_components/ui/avatar";
import { Badge } from "~/_components/ui/badge";
import { Button } from "~/_components/ui/button";
import { TeamDataTable } from "~/app/_features/team/components/team-data-table";
import { TeamSelectList } from "~/app/_features/team/components/TeamSelectList";
import { TeamSettingsDialogForm } from "~/app/_features/team/components/TeamSettingsDialogForm";
import {
  getLeagueTeamsAction,
  getMyTeamInfoAction,
  getTeamInfoByIdAction,
  getTeamRosterByIdAction,
} from "~/app/_features/team/actions/teamActions";
import { getTeamSettingsAction } from "~/app/_features/team/actions/teamSettingsActions";

export const dynamic = "force-dynamic";

export default async function TeamByIdPage({
  params,
}: {
  params: Promise<{ teamId: string }>;
}) {
  await auth.protect();

  const { teamId: rawTeamId } = await params;
  const teamId = Number(rawTeamId);
  if (!Number.isInteger(teamId) || teamId <= 0) {
    notFound();
  }

  const [myTeamInfo, targetTeam, teamData, leagueTeams] = await Promise.all([
    getMyTeamInfoAction(),
    getTeamInfoByIdAction(teamId),
    getTeamRosterByIdAction(teamId),
    getLeagueTeamsAction(),
  ]);

  if (!targetTeam) {
    notFound();
  }

  const isOwner = myTeamInfo?.id === targetTeam.id;
  const teamSettings = isOwner ? await getTeamSettingsAction() : null;
  const teamAbbrev =
    (isOwner ? teamSettings?.teamAbbreviation : targetTeam.abbreviation) ||
    "TM";

  return (
    <div className="flex min-h-screen flex-col p-3 sm:p-4 pb-12 text-foreground">
      <div className="w-full max-w-7xl mx-auto flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-card/60 dark:bg-white/5 backdrop-blur-md rounded-lg border border-border/40 dark:border-white/10">
          <div className="flex items-center gap-3">
            <Avatar className="size-11 border-2 border-border/40 dark:border-white/20 shadow-md">
              <AvatarFallback className="bg-white dark:bg-slate-600 text-stone-900 font-bold text-sm">
                {teamAbbrev}
              </AvatarFallback>
            </Avatar>

            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="text-xl md:text-2xl font-bold tracking-tight">
                  {targetTeam.name}
                </h1>
                {isOwner && teamSettings && (
                  <TeamSettingsDialogForm teamSettingsData={teamSettings} />
                )}
                {!isOwner && (
                  <Badge variant="secondary" className="text-xs ml-1">
                    Read-only
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                Team Roster & Prospects
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isOwner && myTeamInfo && (
              <Button variant="outline" size="sm" asChild>
                <Link href={`/league/team/${myTeamInfo.id}`}>My Team</Link>
              </Button>
            )}
            <TeamSelectList
              teams={leagueTeams}
              currentTeamId={targetTeam.id}
              myTeamId={myTeamInfo?.id}
            />
          </div>
        </div>

        <div className="grow">
          <TeamDataTable data={teamData} isReadOnly={!isOwner} />
        </div>
      </div>
    </div>
  );
}
