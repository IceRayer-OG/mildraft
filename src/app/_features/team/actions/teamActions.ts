"use server";

import { revalidatePath } from "next/cache";
import z from "zod";

import {
  dropPlayerFromMyTeamUseCase,
  getLeagueTeamsUseCase,
  getMyTeamInfoUseCase,
  getMyTeamUseCase,
  getLeagueUnclaimedTeamsUseCase,
  claimTeamUseCase,
  getMyTeamIdUseCase,
} from "../use_cases/teamsUseCase";
import { unclaimedTeamSchema, type UnclaimedTeam } from "../utils/team";

const playerIdSchema = z.number().int().positive();

export async function getMyTeamIdAction() {
  return getMyTeamIdUseCase();
}

export async function getMyTeamAction() {
  return getMyTeamUseCase();
}

export async function dropPlayerFromMyTeamAction(playerId: number) {
  const validPlayerId = playerIdSchema.parse(playerId);
  const dropPlayer = await dropPlayerFromMyTeamUseCase(validPlayerId);
  revalidatePath("/league/team");
  return dropPlayer;
}

export async function getLeagueTeamsAction() {
  return getLeagueTeamsUseCase();
}

export async function getLeagueUnclaimedTeamsAction() {
  return getLeagueUnclaimedTeamsUseCase();
}

export async function getMyTeamInfoAction() {
  return getMyTeamInfoUseCase();
}

export async function claimTeamAction(claimedTeamInfo: UnclaimedTeam) {
  const parsed = unclaimedTeamSchema.safeParse(claimedTeamInfo);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Invalid team selection.",
    };
  }

  const claimedTeam = await claimTeamUseCase(parsed.data);
  revalidatePath("/");
  revalidatePath("/league");
  return claimedTeam;
}
