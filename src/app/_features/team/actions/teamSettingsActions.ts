"use server";

import { revalidatePath } from "next/cache";

import { teamSettingsSchema, type TeamSettings } from "../utils/team";
import {
  updateTeamSettingsUseCase,
  getTeamSettingsUseCase,
} from "../use_cases/teamSettingsUseCases";

export async function updateTeamSettingsAction(
  previousState: { status: string; message: string; data: TeamSettings },
  formData: FormData,
) {
  const mode = formData.get("autoDraftMode");
  const rawLogo = formData.get("teamLogo");
  const logoStr = typeof rawLogo === "string" && rawLogo.trim() !== "" ? rawLogo.trim() : undefined;

  const rawName = formData.get("teamName");
  const rawAbbrev = formData.get("teamAbbreviation");
  const parsed = teamSettingsSchema.safeParse({
    teamName: typeof rawName === "string" ? rawName : "",
    teamAbbreviation: typeof rawAbbrev === "string" ? rawAbbrev : "",
    teamLogo: logoStr,
    autoDraftEnabled: formData.get("autoDraftEnabled") === "on",
    autoDraftMode: mode === "safety_net" ? "safety_net" : "instant",
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Invalid team settings.",
      data: previousState.data,
    };
  }

  const response = await updateTeamSettingsUseCase(parsed.data);
  revalidatePath("/league/team/[teamId]", "page");
  revalidatePath("/league/draft");
  return response;
}

export async function getTeamSettingsAction() {
  try {
    return await getTeamSettingsUseCase();
  } catch (error) {
    console.error("Failed to fetch team settings:", error);
    throw error;
  }
}
