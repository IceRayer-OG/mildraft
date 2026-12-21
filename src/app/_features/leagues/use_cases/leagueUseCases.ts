import "server-only";
import {
  type LeagueSettings,
  type DraftSettings,
  type TeamSettings,
  type LeagueData,
} from "../utils/settings";
import { checkCommissionerAuthorization, requireAuth } from "~/lib/auth";
import {
  updateLeagueSettings,
  updateDraftSettings,
  updateTeamSettings,
  getLeagueSettings,
  getLeagueTeamSettings,
  getDraftSettings,
  getDraftPageDetails,
  getLeagueCoCommissioners,
  updateLeagueCoCommissioners,
} from "../database/queries";
import {
  formatDateToLeagueTimezone,
  formatToUserTimezone,
} from "../utils/date-utils";

import { inngest } from "~/inngest/client";

// import database functions here

export async function getLeagueSettingsUseCase(leagueData: LeagueData) {
  await requireAuth();

  // Fetch league settings from the database
  try {
    const settings = await getLeagueSettings(leagueData);
    return settings;
  } catch (error) {
    console.error("Failed to get league settings:", error);
    return { name: "", abbreviation: "", timezone: "UTC" };
  }
}

export async function updateLeagueSettingsUseCase(
  leagueSettingsData: LeagueSettings,
  leagueData: LeagueData,
) {
  await checkCommissionerAuthorization();

  try {
    await updateLeagueSettings(leagueSettingsData, leagueData);
    return {
      status: "success",
      message: "League settings updated successfully",
      data: leagueSettingsData,
    };
  } catch (error) {
    console.error("Failed to update league settings:", error);
    return {
      status: "error",
      message: "Failed to update league settings",
      data: leagueSettingsData,
    };
  }
}

export async function getDraftSettingsUseCase(leagueData: LeagueData) {
  const defaultSettings = {
    draftEnabled: false,
    snakeDraft: false,
    draftStart: new Date(),
    draftTime: "19:00:00+00",
    pickDuration: 60,
    draftPauseEnabled: false,
    draftPauseStartTime: "00:00:00+00",
    draftPauseEndTime: "00:00:00+00",
  };

  try {
    const settings = await getDraftSettings(leagueData);

    const { dateStr: localStartDate, timeStr: localStartTime } =
      await formatDateToLeagueTimezone(settings.draftStart, settings.timezone);

    settings.draftStart = new Date(localStartDate);
    settings.draftTime = localStartTime;

    return settings;
  } catch (error) {
    console.error("Failed to get draft settings:", error);
    return defaultSettings;
  }
}

export async function getDraftPageDetailsUseCase(leagueData: LeagueData) {
  const draftPageDetailsDefault = {
    userDetails: new Date(),
    serverDetails: new Date(),
  };

  try {
    const draftPageDetailsData = await getDraftPageDetails(leagueData);

    if (!draftPageDetailsData) throw new Error("No start date found");

    const userDateData = await formatToUserTimezone(
      draftPageDetailsData[0]?.draftStart,
    );

    const draftPageDetailsResponse = {
      userDetails: new Date(`${userDateData.dateStr}T${userDateData.timeStr}`),
      serverDetails: draftPageDetailsData[0]?.draftStart as Date,
    };

    // console.log("DEBUG: Draft Page Details Response:", draftPageDetailsResponse);

    return draftPageDetailsResponse;
  } catch (error) {
    console.log("Error:", error);
    return draftPageDetailsDefault;
  }
}

export async function getDraftDetailsUseCase(leagueData: LeagueData) {
  const defaultSettings = {
    draftEnabled: false,
    snakeDraft: false,
    draftStart: new Date(),
    draftTime: "19:00:00+00",
    pickDuration: 60,
    draftPauseEnabled: false,
    draftPauseStartTime: "00:00:00+00",
    draftPauseEndTime: "00:00:00+00",
  };

  try {
    const settings = await getDraftSettings(leagueData);

    const { dateStr: localStartDate, timeStr: localStartTime } =
      await formatToUserTimezone(settings.draftStart);

    settings.draftStart = new Date(localStartDate);
    settings.draftTime = localStartTime;

    return { draftStart: settings.draftStart, draftTime: settings.draftTime };
  } catch (error) {
    console.error("Failed to get draft settings:", error);
    return {
      draftStart: defaultSettings.draftStart,
      draftTime: defaultSettings.draftTime,
    };
  }
}

export async function updateDraftSettingsUseCase(
  draftData: DraftSettings,
  leagueData: LeagueData,
) {
  await checkCommissionerAuthorization();
  const response = {
    status: "",
    message: "",
    data: draftData,
  };

  try {
    await updateDraftSettings(draftData, leagueData);
    response.status = "success";
    response.message = "Draft settings updated successfully";
    response.data = await getDraftSettings(leagueData);
  } catch (error) {
    console.error("Failed to update draft settings:", error);
    response.status = "error";
    response.message = "Failed to update draft settings";
    response.data = draftData;
  }

  if (response.status === "success") {
    const startDate = response.data.draftStart.toISOString();
    const leagueInfo = await getLeagueSettings(leagueData).catch(() => ({
      abbreviation: "SVBB",
    }));

    await inngest.send({
      name: "draft/draftStart.changed",
      data: { draftId: leagueData.draftId, leagueId: leagueData.leagueId },
    });

    if (draftData.draftEnabled) {
      await inngest.send({
        name: "draft/draft.start",
        data: {
          draftStart: startDate,
          draftId: leagueData.draftId,
          leagueId: leagueData.leagueId,
          leagueName: leagueInfo.abbreviation || "SVBB",
        },
      });
    }
  }

  return response;
}

export async function getTeamSettingsUseCase(leagueData: LeagueData) {
  await requireAuth();

  try {
    const settings = await getLeagueTeamSettings(leagueData);
    return settings;
  } catch (error) {
    console.error("Failed to get team settings:", error);
    return { teamsAllowed: 10, logoEnabled: true };
  }
}

export async function updateTeamSettingsUseCase(
  teamData: TeamSettings,
  leagueData: LeagueData,
) {
  await checkCommissionerAuthorization();

  try {
    await updateTeamSettings(teamData, leagueData);
    return {
      status: "success",
      message: "Team settings updated successfully",
      data: teamData,
    };
  } catch (error) {
    console.error("Failed to update team settings:", error);
    return {
      status: "error",
      message: "Failed to update team settings",
      data: teamData,
    };
  }
}

export async function getLeagueCoCommissionersUseCase(leagueData: LeagueData) {
  await checkCommissionerAuthorization(leagueData.leagueId);

  try {
    return await getLeagueCoCommissioners(leagueData);
  } catch (error) {
    console.error("Failed to get league co-commissioners:", error);
    return { commissioner: null, coCommissioners: [], candidates: [] };
  }
}

export async function updateLeagueCoCommissionersUseCase(
  coCommissioners: string[],
  leagueData: LeagueData,
) {
  await checkCommissionerAuthorization(leagueData.leagueId);

  try {
    const current = await getLeagueCoCommissioners(leagueData);
    const uniqueCoCommissioners = Array.from(
      new Set(
        coCommissioners.filter((id) => id && id !== current.commissioner),
      ),
    );

    await updateLeagueCoCommissioners(uniqueCoCommissioners, leagueData);
    return {
      status: "success" as const,
      message: "Co-commissioners updated successfully",
      data: uniqueCoCommissioners,
    };
  } catch (error) {
    console.error("Failed to update co-commissioners:", error);
    return {
      status: "error" as const,
      message: "Failed to update co-commissioners",
      data: coCommissioners,
    };
  }
}
