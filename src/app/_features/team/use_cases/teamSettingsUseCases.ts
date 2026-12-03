import "server-only";

import { requireAuth } from "~/lib/auth";
import { type TeamSettings } from "../utils/team";
import {
  updateTeamSettings,
  getTeamSettings,
  getTeamSettingsById,
} from "../database/queries";

export async function updateTeamSettingsUseCase(teamData: TeamSettings) {
  const userId = await requireAuth();

  try {
    await updateTeamSettings(teamData, userId);
    return {
      status: "success",
      message: "Team settings updated successfully.",
      data: teamData,
    };
  } catch (error) {
    console.error("Failed to update team settings:", error);
    return {
      status: "error",
      message: "Failed to update team settings.",
      data: teamData,
    };
  }
}

export async function getTeamSettingsUseCase() {
  const userId = await requireAuth();

  try {
    const teamSettings = await getTeamSettings(userId);
    if (!teamSettings) {
      throw new Error("No team settings found for the user");
    }
    return {
      teamName: teamSettings.name,
      teamAbbreviation: teamSettings.abbreviation,
      teamLogo: undefined,
      autoDraftEnabled: teamSettings.autoDraftEnabled,
      autoDraftMode:
        teamSettings.autoDraftMode === "safety_net" ? "safety_net" : "instant",
    } as TeamSettings;
  } catch (error) {
    console.error("Failed to fetch team settings:", error);
    throw error;
  }
}

export async function getTeamSettingsByIdUseCase(teamId: number) {
  await requireAuth();

  try {
    const teamSettings = await getTeamSettingsById(teamId);
    if (!teamSettings) {
      throw new Error("No team settings found for the user");
    }
    return {
      teamName: teamSettings.name,
      teamAbbreviation: teamSettings.abbreviation,
      teamLogo: undefined,
      autoDraftEnabled: teamSettings.autoDraftEnabled,
      autoDraftMode:
        teamSettings.autoDraftMode === "safety_net" ? "safety_net" : "instant",
    } as TeamSettings;
  } catch (error) {
    console.error("Failed to fetch team settings:", error);
    throw error;
  }
}
