import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "~/_components/ui/dialog";
import { Button } from "~/_components/ui/button";
import { LeagueSettingsTabsCard } from "./SettingsCard";
import { LucideSettings } from "lucide-react";

import { type LeagueData } from "../utils/settings";
import {
  getLeagueSettingsAction,
  getTeamSettingsAction,
  getDraftSettingsAction,
  getLeagueCoCommissionersAction,
} from "../actions/leagueActions";
import { getActiveDraftAction } from "~/app/_features/drafts/actions/draftActions";
import { isCommissionerUser } from "~/lib/auth";

export async function SettingDialog() {
  const isCommissioner = await isCommissionerUser();
  if (!isCommissioner) {
    return null;
  }

  const activeDraft = await getActiveDraftAction(1);
  const leagueData: LeagueData = {
    leagueId: 1,
    draftId: activeDraft?.id ?? 1,
  };

  const [
    teamData,
    leagueSettingsData,
    draftSettingsData,
    coCommissionersData,
  ] = await Promise.all([
    getTeamSettingsAction(leagueData),
    getLeagueSettingsAction(leagueData),
    getDraftSettingsAction(leagueData),
    getLeagueCoCommissionersAction(leagueData),
  ]);

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost">
          <LucideSettings />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader className="items-center">
          <DialogTitle>Settings</DialogTitle>
          <DialogDescription>Settings for the League.</DialogDescription>
        </DialogHeader>
        <LeagueSettingsTabsCard
          teamSettingsData={teamData}
          leagueData={leagueData}
          leagueSettingsData={leagueSettingsData}
          draftSettingsData={draftSettingsData}
          coCommissionersData={coCommissionersData}
        />
      </DialogContent>
    </Dialog>
  );
}
