import "server-only";
import { auth } from "@clerk/nextjs/server";

import { requireAuth } from "~/lib/auth";
import {
  type UnclaimedTeam,
  type Team,
  type TeamPlayers,
} from "../utils/team";
import {
  dropPlayerFromMyTeam,
  getAllTeamsInLeague,
  getMyTeam,
  getTeamIdByUserId,
  getTeamRosterById,
  getTeamSettings,
  getTeamSettingsById,
  getLeagueUnclaimedTeams,
  postClaimTeam,
} from "../database/queries";

export async function getMyTeamIdUseCase() {
  const userId = await requireAuth();
  const teamId = await getTeamIdByUserId(userId);
  if (!teamId) {
    return [];
  }
  return teamId;
}

export async function getMyTeamUseCase() {
  const userId = await requireAuth();
  const team = await getTeamSettings(userId);
  if (!team) {
    return [];
  }
  const myTeam = await getMyTeam(userId);
  return myTeam as TeamPlayers[];
}

export async function dropPlayerFromMyTeamUseCase(playerId: number) {
  const userId = await requireAuth();
  await dropPlayerFromMyTeam(playerId, userId);
  return true;
}

export async function getLeagueTeamsUseCase() {
  await requireAuth();
  const allTeams = await getAllTeamsInLeague();
  if (allTeams === null) throw new Error("Error getting your League's team");
  return allTeams as Team[];
}

export async function getMyTeamInfoUseCase(): Promise<Team | null> {
  const userId = await requireAuth();
  const myTeamInfo = await getTeamSettings(userId);
  if (!myTeamInfo) return null;
  return myTeamInfo as Team;
}

export async function getTeamInfoByIdUseCase(teamId: number): Promise<Team | null> {
  await requireAuth();
  const team = await getTeamSettingsById(teamId);
  if (!team) return null;
  return team as Team;
}

export async function getTeamRosterByIdUseCase(teamId: number): Promise<TeamPlayers[]> {
  await requireAuth();
  const roster = await getTeamRosterById(teamId);
  return roster as TeamPlayers[];
}

export async function getLeagueUnclaimedTeamsUseCase() {
  const unclaimedTeams = await getLeagueUnclaimedTeams();
  return unclaimedTeams as UnclaimedTeam[];
}

export async function claimTeamUseCase(claimedTeam: UnclaimedTeam) {
  const { userId } = await auth();
  if (!userId) {
    return {
      status: "error",
      message: "You must be signed in to claim a team.",
    };
  }

  const result = await postClaimTeam(claimedTeam.id, userId);
  if (!result.ok) {
    return {
      status: "error",
      message: result.reason,
    };
  }

  return {
    status: "success",
    message: `${result.name} claimed successfully`,
  };
}
