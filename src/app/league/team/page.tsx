import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";

import { Button } from "~/_components/ui/button";
import { TeamSelectList } from "~/app/_features/team/components/TeamSelectList";
import {
  getLeagueTeamsAction,
  getMyTeamInfoAction,
} from "~/app/_features/team/actions/teamActions";

export const dynamic = "force-dynamic";

export default async function TeamPage() {
  await auth.protect();

  const myTeamInfo = await getMyTeamInfoAction();

  if (myTeamInfo) {
    redirect(`/league/team/${myTeamInfo.id}`);
  }

  const leagueTeams = await getLeagueTeamsAction();

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center p-4 text-foreground">
      <div className="flex max-w-md flex-col items-center gap-4 rounded-xl border border-border/40 bg-card/80 p-6 text-center shadow-xl backdrop-blur-md">
        <h1 className="text-xl font-bold tracking-tight">
          No Team Claimed Yet
        </h1>
        <p className="text-sm text-muted-foreground">
          You haven&apos;t claimed a team in this league yet. Head back to the
          home page to claim an available franchise, or browse another
          team&apos;s roster below.
        </p>
        <div className="flex flex-col sm:flex-row items-center gap-3 pt-1">
          <Button asChild>
            <Link href="/">Claim a Team</Link>
          </Button>
          {leagueTeams.length > 0 && (
            <TeamSelectList teams={leagueTeams} />
          )}
        </div>
      </div>
    </div>
  );
}
