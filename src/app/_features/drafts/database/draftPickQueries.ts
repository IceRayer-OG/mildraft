import "server-only";
import { db } from "~/server/db";
import { eq, and, asc, desc, sql } from "drizzle-orm";
import { draftPicks, players, pros, teams } from "~/server/db/schema";
import { normalizeDiacritics } from "~/lib/utils";

export async function getFirstDraftPick(draftId: number) {
  const [firstPick] = await db
    .select({
      pickId: draftPicks.id,
      pickNumber: draftPicks.pickNumber,
      teamName: teams.name,
    })
    .from(draftPicks)
    .where(
      and(
        eq(draftPicks.draftId, draftId),
        eq(draftPicks.pickMade, false),
      ),
    )
    .orderBy(asc(draftPicks.pickNumber))
    .limit(1)
    .leftJoin(teams, eq(draftPicks.teamId, teams.id));

  return firstPick;
}

export async function startPickClock(
  pickId: number,
  startPickAt: Date,
  deadline: Date,
  draftId?: number,
) {
  const conditions = [eq(draftPicks.id, pickId)];
  if (draftId != null) {
    conditions.push(eq(draftPicks.draftId, draftId));
  }

  const pickData = await db
    .update(draftPicks)
    .set({
      status: "on the clock",
      isOnClock: true,
      onClockAt: startPickAt,
      clockEndsAt: deadline,
    })
    .where(and(...conditions))
    .returning({
      pickId: draftPicks.id,
      pickNumber: draftPicks.pickNumber,
      draftId: draftPicks.draftId,
      teamId: draftPicks.teamId,
      startsAt: draftPicks.onClockAt,
      endsAt: draftPicks.clockEndsAt,
    });

  const updated = pickData[0];
  if (!updated) throw new Error("No Pick to set");

  const [team] = await db
    .select({ name: teams.name })
    .from(teams)
    .where(eq(teams.id, updated.teamId))
    .limit(1);

  return {
    pickId: updated.pickId,
    pickNumber: updated.pickNumber,
    draftId: updated.draftId,
    teamName: team?.name ?? undefined,
    startsAt: updated.startsAt!,
    endsAt: updated.endsAt!,
  };
}

export async function updateDraftPickOverdue(pickId: number) {
  await db
    .update(draftPicks)
    .set({
      status: "overdue",
      isOnClock: false,
      isAutoSkipped: true,
    })
    .where(and(eq(draftPicks.id, pickId), eq(draftPicks.pickMade, false)));

  const [pickData] = await db
    .select({
      id: draftPicks.id,
      draftId: draftPicks.draftId,
      pickNumber: draftPicks.pickNumber,
      teamName: teams.name,
    })
    .from(draftPicks)
    .where(eq(draftPicks.id, pickId))
    .leftJoin(teams, eq(draftPicks.teamId, teams.id))
    .limit(1);

  return pickData;
}

export async function getDraftResults(draftId: number) {
  return db
    .select({
      pickNumber: draftPicks.pickNumber,
      playerName: sql<string>`COALESCE(${pros.playerName}, ${draftPicks.writeInName})`.as(
        "player_name",
      ),
      teamName: teams.name,
    })
    .from(draftPicks)
    .where(and(eq(draftPicks.pickMade, true), eq(draftPicks.draftId, draftId)))
    .leftJoin(pros, eq(draftPicks.playerId, pros.id))
    .leftJoin(teams, eq(draftPicks.teamId, teams.id))
    .orderBy(desc(draftPicks.pickNumber));
}

/**
 * Checks whether a write-in player name conflicts with:
 *  1) an existing prospect in `mildraft_pros` (who should be drafted normally, not written in),
 *  2) a write-in pick already submitted in this draft, or
 *  3) a rostered player in `mildraft_player` for this league.
 */
export async function checkWriteInNameAvailable(
  playerName: string,
  draftId: number,
  leagueId = 1,
): Promise<{ available: boolean; reason?: string }> {
  const normalized = normalizeDiacritics(playerName);

  const [existingPro, existingWriteIn, existingRosterPlayer] =
    await Promise.all([
      db
        .select({ id: pros.id, name: pros.playerName })
        .from(pros)
        .where(
          sql`translate(lower(${pros.playerName}), 'áéíóúüñ', 'aeiouun') = ${normalized}`,
        )
        .limit(1),
      db
        .select({ id: draftPicks.id })
        .from(draftPicks)
        .where(
          and(
            eq(draftPicks.draftId, draftId),
            eq(draftPicks.pickMade, true),
            sql`translate(lower(${draftPicks.writeInName}), 'áéíóúüñ', 'aeiouun') = ${normalized}`,
          ),
        )
        .limit(1),
      db
        .select({ id: players.id })
        .from(players)
        .leftJoin(pros, eq(players.proId, pros.id))
        .where(
          and(
            eq(players.leagueId, leagueId),
            sql`translate(lower(COALESCE(${pros.playerName}, ${players.name})), 'áéíóúüñ', 'aeiouun') = ${normalized}`,
          ),
        )
        .limit(1),
    ]);

  if (existingRosterPlayer[0]) {
    return {
      available: false,
      reason: `${playerName} is already on a team roster in this league`,
    };
  }

  if (existingWriteIn[0]) {
    return {
      available: false,
      reason: `${playerName} has already been drafted in this draft`,
    };
  }

  if (existingPro[0]) {
    return {
      available: false,
      reason: `${existingPro[0].name ?? playerName} is already in the prospect database—select them from the draft board instead of writing them in`,
    };
  }

  return { available: true };
}

export async function checkPlayerAlreadyDrafted(
  playerId: number,
  draftId: number,
): Promise<boolean> {
  const existingPick = await db
    .select({ id: draftPicks.id })
    .from(draftPicks)
    .where(
      and(
        eq(draftPicks.draftId, draftId),
        eq(draftPicks.playerId, playerId),
        eq(draftPicks.pickMade, true),
      ),
    )
    .limit(1);

  return existingPick.length > 0;
}

export async function getPickWithTeamDetails(pickId: number) {
  const [pick] = await db
    .select({
      pickId: draftPicks.id,
      pickNumber: draftPicks.pickNumber,
      draftId: draftPicks.draftId,
      leagueId: draftPicks.leagueId,
      status: draftPicks.status,
      pickMade: draftPicks.pickMade,
      teamId: teams.id,
      teamName: teams.name,
      ownerId: teams.ownerId,
      autoDraftEnabled: teams.autoDraftEnabled,
      autoDraftMode: teams.autoDraftMode,
    })
    .from(draftPicks)
    .innerJoin(teams, eq(draftPicks.teamId, teams.id))
    .where(eq(draftPicks.id, pickId))
    .limit(1);

  return pick ?? null;
}
