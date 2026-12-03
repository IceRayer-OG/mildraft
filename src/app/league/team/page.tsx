import Link from "next/link";
import { auth } from "@clerk/nextjs/server";

import { Avatar, AvatarFallback } from "~/_components/ui/avatar";
import { Button } from "~/_components/ui/button";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "~/_components/ui/popover";
import { TeamDataTable } from "~/app/_features/team/components/team-data-table";
import { TeamSettingsDialogForm } from "~/app/_features/team/components/TeamSettingsDialogForm";
import {
  getMyTeamAction,
  getMyTeamInfoAction,
} from "~/app/_features/team/actions/teamActions";
import { getTeamSettingsAction } from "~/app/_features/team/actions/teamSettingsActions";

export const dynamic = "force-dynamic";

export default async function TeamPage() {
  await auth.protect();

  const myTeamInfo = await getMyTeamInfoAction();

  if (!myTeamInfo) {
    return (
      <div className="flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center p-4 text-foreground">
        <div className="flex max-w-md flex-col items-center gap-4 rounded-xl border border-border/40 bg-card/80 p-6 text-center shadow-xl backdrop-blur-md">
          <h1 className="text-xl font-bold tracking-tight">
            No Team Claimed Yet
          </h1>
          <p className="text-sm text-muted-foreground">
            You haven&apos;t claimed a team in this league yet. Head back to the
            home page to claim an available franchise.
          </p>
          <Button asChild>
            <Link href="/">Claim a Team</Link>
          </Button>
        </div>
      </div>
    );
  }

  const [teamData, teamSettings] = await Promise.all([
    getMyTeamAction(),
    getTeamSettingsAction(),
  ]);

  const teamAbbrev = teamSettings?.teamAbbreviation || "TM";

  return (
    <div className="flex min-h-screen flex-col p-3 sm:p-4 pb-12 text-foreground">
      <div className="w-full max-w-7xl mx-auto flex flex-col gap-4">
        <div className="flex items-center justify-start gap-3 p-3 bg-card/60 dark:bg-white/5 backdrop-blur-md rounded-lg border border-border/40 dark:border-white/10">
          <Popover>
            <PopoverTrigger className="flex items-center gap-2 cursor-pointer hover:opacity-90 transition-opacity">
              <Avatar className="size-11 bg-white border-2 border-border/40 dark:border-white/20 shadow-md">
                <AvatarFallback className="text-stone-900 font-bold text-sm">
                  {teamAbbrev}
                </AvatarFallback>
              </Avatar>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-2 bg-popover border-border text-popover-foreground shadow-xl">
              <TeamSettingsDialogForm teamSettingsData={teamSettings} />
            </PopoverContent>
          </Popover>

          <div>
            <h1 className="text-xl md:text-2xl font-bold tracking-tight">
              {myTeamInfo.name}
            </h1>
            <p className="text-xs text-muted-foreground">
              Team Roster & Prospects
            </p>
          </div>
        </div>

        <div className="grow">
          <TeamDataTable data={teamData} />
        </div>
      </div>
    </div>
  );
}
