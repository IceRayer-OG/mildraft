// React
import { Suspense, use } from "react";

// UI Elements
import { 
  Avatar, 
  AvatarFallback 
} from "~/_components/ui/avatar";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "~/_components/ui/popover";
import { TeamsTableLoading } from "~/app/_features/team/components/TeamsLoading";

// Components
import { TeamDataTable } from "~/app/_features/team/components/team-data-table";
import { TeamSettingsDialogForm } from "~/app/_features/team/components/TeamSettingsDialogForm";

// Actions
import { getMyTeamAction, getMyTeamInfoAction } from "~/app/_features/team/actions/teamActions";
import { getTeamSettingsAction } from "~/app/_features/team/actions/teamSettingsActions";

export const dynamic = 'force-dynamic';

export default function TeamPage() {
  const teamData = use(getMyTeamAction());
  const teamSettings = use(getTeamSettingsAction());
  const myTeamInfo = use(getMyTeamInfoAction());

  const teamAbbrev = teamSettings?.teamAbbreviation || "TM";

  return (
    <div className="flex min-h-screen flex-col p-3 sm:p-4 pb-12 text-foreground">
      <div className="w-full max-w-7xl mx-auto flex flex-col gap-4">
        {/* Team Header */}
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
              <Suspense fallback={<p className="h-12 w-75 text-muted-foreground">Loading...</p>}>
                <TeamSettingsDialogForm teamSettingsData={teamSettings} />
              </Suspense>
            </PopoverContent>
          </Popover>

          <div>
            <Suspense fallback={<p className="h-8 w-48 bg-muted rounded animate-pulse" />}>
              <h1 className="text-xl md:text-2xl font-bold tracking-tight">
                {myTeamInfo.name}
              </h1>
            </Suspense>
            <p className="text-xs text-muted-foreground">
              Team Roster & Prospects
            </p>
          </div>
        </div>

        {/* Team Roster Table */}
        <div className="grow">
          <Suspense fallback={<TeamsTableLoading />}>
            <TeamDataTable data={teamData} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
