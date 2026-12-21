"use server";

import { revalidatePath } from "next/cache";

import { requireAuth } from "~/lib/auth";
import {
  coCommissionersSchema,
  draftSettingsSchema,
  leagueDataSchema,
  leagueSettingsSchema,
  teamSettingsSchema,
  type LeagueSettings,
  type TeamSettings,
  type DraftSettings,
  type LeagueData,
} from "../utils/settings";
import {
  updateLeagueSettingsUseCase,
  updateDraftSettingsUseCase,
  updateTeamSettingsUseCase,
  getLeagueSettingsUseCase,
  getTeamSettingsUseCase,
  getDraftSettingsUseCase,
  getDraftDetailsUseCase,
  getDraftPageDetailsUseCase,
  getLeagueCoCommissionersUseCase,
  updateLeagueCoCommissionersUseCase,
} from "../use_cases/leagueUseCases";

function getFormString(formData: FormData, key: string): string {
  const val = formData.get(key);
  return typeof val === "string" ? val : "";
}

export async function getLeagueSettingsAction(leagueData: LeagueData) {
  const validLeague = leagueDataSchema.parse(leagueData);
  return getLeagueSettingsUseCase(validLeague);
}

export async function updateLeagueSettingsAction(
  leagueData: LeagueData,
  previousState: {
    status: string;
    message: string;
    data: LeagueSettings;
  },
  formData: FormData,
) {
  const validLeague = leagueDataSchema.parse(leagueData);
  const rawData = {
    name: getFormString(formData, "leagueName"),
    abbreviation: getFormString(formData, "leagueAbbreviation"),
    timezone: getFormString(formData, "leagueTimezone"),
  };

  const parsed = leagueSettingsSchema.safeParse(rawData);
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Invalid league settings",
      data: previousState.data,
    };
  }

  const response = await updateLeagueSettingsUseCase(parsed.data, validLeague);
  revalidatePath("/league");
  return response;
}

export async function getDraftPageDetailsAction(leagueData: LeagueData) {
  await requireAuth();
  const validLeague = leagueDataSchema.parse(leagueData);
  return getDraftPageDetailsUseCase(validLeague);
}

export async function getDraftSettingsAction(leagueData: LeagueData) {
  await requireAuth();
  const validLeague = leagueDataSchema.parse(leagueData);
  return getDraftSettingsUseCase(validLeague);
}

export async function getDraftDetailsAction(leagueData: LeagueData) {
  await requireAuth();
  const validLeague = leagueDataSchema.parse(leagueData);
  return getDraftDetailsUseCase(validLeague);
}

export async function updateDraftSettingsAction(
  leagueData: LeagueData,
  previousState: {
    status: string;
    message: string;
    data: DraftSettings;
  },
  formData: FormData,
) {
  const validLeague = leagueDataSchema.parse(leagueData);
  const rawDate = getFormString(formData, "draftStartDate");
  const rawData = {
    draftEnabled: Boolean(formData.get("draftEnabled")),
    snakeDraft: Boolean(formData.get("snakeDraft")),
    draftStart: new Date(rawDate),
    draftTime: getFormString(formData, "draftStartTime"),
    pickDuration: Number(formData.get("pickDuration")),
    draftPauseEnabled: Boolean(formData.get("draftPauseEnabled")),
    draftPauseStartTime: getFormString(formData, "draftPauseStartTime"),
    draftPauseEndTime: getFormString(formData, "draftPauseEndTime"),
  };

  const parsed = draftSettingsSchema.safeParse(rawData);
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Invalid draft settings",
      data: previousState.data,
    };
  }

  const response = await updateDraftSettingsUseCase(parsed.data, validLeague);
  revalidatePath("/league");
  return response;
}

export async function getTeamSettingsAction(leagueData: LeagueData) {
  const validLeague = leagueDataSchema.parse(leagueData);
  return getTeamSettingsUseCase(validLeague);
}

export async function updateTeamSettingsAction(
  leagueData: LeagueData,
  previousState: {
    status: string;
    message: string;
    data: TeamSettings;
  },
  formData: FormData,
) {
  const validLeague = leagueDataSchema.parse(leagueData);
  const rawData = {
    logoEnabled: Boolean(formData.get("teamLogosEnabled")),
    teamsAllowed: Number(formData.get("teamsAllowed")),
  };

  const parsed = teamSettingsSchema.safeParse(rawData);
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Invalid team settings",
      data: previousState.data,
    };
  }

  const response = await updateTeamSettingsUseCase(parsed.data, validLeague);
  revalidatePath("/league");
  return response;
}

export async function getLeagueCoCommissionersAction(leagueData: LeagueData) {
  const validLeague = leagueDataSchema.parse(leagueData);
  return getLeagueCoCommissionersUseCase(validLeague);
}

export async function updateLeagueCoCommissionersAction(
  leagueData: LeagueData,
  coCommissioners: string[],
) {
  const validLeague = leagueDataSchema.parse(leagueData);
  const parsed = coCommissionersSchema.safeParse({ coCommissioners });
  if (!parsed.success) {
    return {
      status: "error" as const,
      message:
        parsed.error.issues[0]?.message ?? "Invalid co-commissioner selection",
      data: coCommissioners,
    };
  }

  const response = await updateLeagueCoCommissionersUseCase(
    parsed.data.coCommissioners,
    validLeague,
  );
  revalidatePath("/league");
  revalidatePath("/league/draft");
  revalidatePath("/league/players");
  return response;
}
