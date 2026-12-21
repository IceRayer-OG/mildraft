import "server-only";
import { db } from "~/server/db";
import { leagues, settings, draftSettings, teams } from "~/server/db/schema";
import { eq, and, isNotNull, asc } from "drizzle-orm";
import {
  type LeagueSettings,
  type DraftSettings,
  type TeamSettings,
  type LeagueData,
  type LeagueCoCommissionerData,
} from "../utils/settings";
import { convertToUTC } from "../utils/date-utils";

export async function getLeagueSettings(
  leagueData: LeagueData,
): Promise<LeagueSettings> {
  const [row] = await db
    .select()
    .from(settings)
    .where(eq(settings.leagueId, leagueData.leagueId))
    .limit(1);

  if (!row) throw new Error("League settings not found");

  return {
    name: row.name ?? "",
    abbreviation: row.abbreviation ?? "",
    timezone: row.timezone ?? "America/Los_Angeles",
  };
}

export async function updateLeagueSettings(
  data: LeagueSettings,
  leagueData: LeagueData,
): Promise<boolean> {
  await db.transaction(async (tx) => {
    await tx
      .update(settings)
      .set({
        name: data.name,
        abbreviation: data.abbreviation,
        timezone: data.timezone,
      })
      .where(eq(settings.leagueId, leagueData.leagueId));

    await tx
      .update(leagues)
      .set({
        name: data.name,
        abbreviation: data.abbreviation.slice(0, 4),
        timezone: data.timezone,
      })
      .where(eq(leagues.id, leagueData.leagueId));
  });

  return true;
}

export async function getLeagueCoCommissioners(
  leagueData: LeagueData,
): Promise<LeagueCoCommissionerData> {
  const [row] = await db
    .select({
      commissioner: leagues.commissioner,
      coCommissioners: leagues.coCommissioners,
    })
    .from(leagues)
    .where(eq(leagues.id, leagueData.leagueId))
    .limit(1);

  if (!row) throw new Error("League not found");

  const teamRows = await db
    .select({
      teamId: teams.id,
      teamName: teams.name,
      ownerId: teams.ownerId,
    })
    .from(teams)
    .where(
      and(eq(teams.leagueId, leagueData.leagueId), isNotNull(teams.ownerId)),
    )
    .orderBy(asc(teams.name));

  const candidates = teamRows
    .filter(
      (t): t is { teamId: number; teamName: string; ownerId: string } =>
        Boolean(t.ownerId) && t.ownerId !== row.commissioner,
    );

  return {
    commissioner: row.commissioner,
    coCommissioners: row.coCommissioners ?? [],
    candidates,
  };
}

export async function updateLeagueCoCommissioners(
  coCommissioners: string[],
  leagueData: LeagueData,
): Promise<boolean> {
  await db
    .update(leagues)
    .set({ coCommissioners })
    .where(eq(leagues.id, leagueData.leagueId));

  return true;
}

export async function getDraftSettings(
  leagueData: LeagueData,
): Promise<DraftSettings & { timezone: string }> {
  const [leagueSettingsRow] = await db
    .select()
    .from(settings)
    .where(eq(settings.leagueId, leagueData.leagueId))
    .limit(1);

  if (!leagueSettingsRow) throw new Error("League settings not found");

  const [draftSettingsData] = await db
    .select()
    .from(draftSettings)
    .where(
      and(
        eq(draftSettings.leagueId, leagueData.leagueId),
        eq(draftSettings.draftId, leagueData.draftId),
      ),
    )
    .limit(1);

  if (!draftSettingsData) throw new Error("Draft settings not found");

  return {
    draftEnabled: leagueSettingsRow.draftsEnabled ?? false,
    snakeDraft: draftSettingsData.snakeDraft ?? false,
    draftStart: draftSettingsData.startDate,
    draftTime: draftSettingsData.draftStartTime ?? "19:00:00",
    pickDuration: draftSettingsData.pickDuration ?? 4,
    draftPauseEnabled: draftSettingsData.overnightPauseEnable ?? false,
    draftPauseStartTime: draftSettingsData.pauseStartTime
      ? draftSettingsData.pauseStartTime.slice(0, 5)
      : "00:00",
    draftPauseEndTime: draftSettingsData.pauseEndTime
      ? draftSettingsData.pauseEndTime.slice(0, 5)
      : "08:00",
    timezone: leagueSettingsRow.timezone ?? "America/Los_Angeles",
  };
}

export async function getDraftPageDetails(leagueData: LeagueData) {
  const draftSettingsData = await db
    .select({
      draftStart: draftSettings.startDate,
    })
    .from(draftSettings)
    .where(
      and(
        eq(draftSettings.leagueId, leagueData.leagueId),
        eq(draftSettings.draftId, leagueData.draftId),
      ),
    )
    .limit(1);

  if (draftSettingsData.length === 0) {
    throw new Error("Draft settings not found");
  }

  return draftSettingsData;
}

export async function updateDraftSettings(
  draftData: DraftSettings,
  leagueData: LeagueData,
): Promise<boolean> {
  const [leagueSettingsRow] = await db
    .select({ timezone: settings.timezone })
    .from(settings)
    .where(eq(settings.leagueId, leagueData.leagueId))
    .limit(1);

  const leagueTimezone =
    leagueSettingsRow?.timezone ?? "America/Los_Angeles";

  const startDateUTC = await convertToUTC(
    draftData.draftStart.toISOString(),
    draftData.draftTime,
    leagueTimezone,
  );

  const pauseStartNormalized = draftData.draftPauseStartTime.includes("-") || draftData.draftPauseStartTime.includes("+")
    ? draftData.draftPauseStartTime
    : `${draftData.draftPauseStartTime}-08`;
  const pauseEndNormalized = draftData.draftPauseEndTime.includes("-") || draftData.draftPauseEndTime.includes("+")
    ? draftData.draftPauseEndTime
    : `${draftData.draftPauseEndTime}-08`;

  await db.transaction(async (tx) => {
    await tx
      .update(settings)
      .set({ draftsEnabled: draftData.draftEnabled })
      .where(eq(settings.leagueId, leagueData.leagueId));

    const updated = await tx
      .update(draftSettings)
      .set({
        snakeDraft: draftData.snakeDraft,
        startDate: startDateUTC,
        draftStartDate: new Date(draftData.draftStart),
        draftStartTime: draftData.draftTime,
        pickDuration: draftData.pickDuration,
        overnightPauseEnable: draftData.draftPauseEnabled,
        pauseStartTime: pauseStartNormalized,
        pauseEndTime: pauseEndNormalized,
      })
      .where(
        and(
          eq(draftSettings.leagueId, leagueData.leagueId),
          eq(draftSettings.draftId, leagueData.draftId),
        ),
      )
      .returning({ id: draftSettings.id });

    if (updated.length === 0) {
      await tx.insert(draftSettings).values({
        leagueId: leagueData.leagueId,
        draftId: leagueData.draftId,
        snakeDraft: draftData.snakeDraft,
        startDate: startDateUTC,
        draftStartDate: new Date(draftData.draftStart),
        draftStartTime: draftData.draftTime,
        pickDuration: draftData.pickDuration,
        overnightPauseEnable: draftData.draftPauseEnabled,
        pauseStartTime: pauseStartNormalized,
        pauseEndTime: pauseEndNormalized,
      });
    }
  });

  return true;
}

export async function getLeagueTeamSettings(
  leagueData: LeagueData,
): Promise<TeamSettings> {
  const [row] = await db
    .select()
    .from(settings)
    .where(eq(settings.leagueId, leagueData.leagueId))
    .limit(1);

  if (!row) throw new Error("League settings not found");

  return {
    logoEnabled: row.teamLogosEnabled ?? true,
    teamsAllowed: row.teams ?? 12,
  };
}

export async function updateTeamSettings(
  data: TeamSettings,
  leagueData: LeagueData,
): Promise<boolean> {
  await db
    .update(settings)
    .set({ teams: data.teamsAllowed, teamLogosEnabled: data.logoEnabled })
    .where(eq(settings.leagueId, leagueData.leagueId));
  return true;
}
