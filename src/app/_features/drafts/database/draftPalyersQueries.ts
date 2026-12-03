import "server-only";
import { db } from "~/server/db";
import { eq, notInArray, and, isNotNull, inArray } from "drizzle-orm";
import { draftPicks, pros, players } from "~/server/db/schema";
import { requireActiveDraftId } from "./queries";

export async function getDraftablePlayers(draftId?: number, leagueId = 1) {
  const targetDraftId = draftId ?? (await requireActiveDraftId(leagueId));

  const draftedPlayers = db
    .select({ pickedPlayer: draftPicks.playerId })
    .from(draftPicks)
    .where(
      and(eq(draftPicks.draftId, targetDraftId), isNotNull(draftPicks.playerId)),
    );

  const playersOnTeams = db
    .select({ playerOnTeam: players.proId })
    .from(players)
    .where(eq(players.leagueId, leagueId));

  const draftablePlayers = await db
    .select()
    .from(pros)
    .where(
      and(
        notInArray(pros.id, draftedPlayers),
        notInArray(pros.id, playersOnTeams),
      ),
    );

  if (draftablePlayers === null) throw new Error("Error getting draft players");

  return draftablePlayers;
}

export async function getDraftedPlayers(draftId?: number, leagueId = 1) {
  const targetDraftId = draftId ?? (await requireActiveDraftId(leagueId));

  const completedDraftPicks = db
    .select({ pickedPlayer: draftPicks.playerId })
    .from(draftPicks)
    .where(
      and(eq(draftPicks.draftId, targetDraftId), isNotNull(draftPicks.playerId)),
    );

  return db.select().from(pros).where(inArray(pros.id, completedDraftPicks));
}
