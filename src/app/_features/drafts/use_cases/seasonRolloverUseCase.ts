import "server-only";

import { db } from "~/server/db";
import { eq, and, isNotNull } from "drizzle-orm";
import {
  drafts,
  draftPicks,
  draftSettings,
  players,
  pros,
} from "~/server/db/schema";
import { getActiveDraft } from "../database/queries";
import { checkCommissionerAuthorization } from "~/lib/auth";

export async function rolloverSeasonUseCase(leagueId = 1) {
  await checkCommissionerAuthorization(leagueId);

  const activeDraft = await getActiveDraft(leagueId);
  if (!activeDraft) {
    throw new Error("No draft found to roll over");
  }

  const currentYear = activeDraft.draftYear ?? new Date().getFullYear();
  const nextDraftYear = currentYear + 1;

  const result = await db.transaction(async (tx) => {
    const completedPicks = await tx
      .select({
        pickId: draftPicks.id,
        playerId: draftPicks.playerId,
        teamId: draftPicks.teamId,
        leagueId: draftPicks.leagueId,
        playerName: pros.playerName,
        positions: pros.position,
      })
      .from(draftPicks)
      .where(
        and(
          eq(draftPicks.draftId, activeDraft.id),
          eq(draftPicks.pickMade, true),
          isNotNull(draftPicks.playerId),
        ),
      )
      .leftJoin(pros, eq(draftPicks.playerId, pros.id));

    const rosterRows = completedPicks
      .filter(
        (pick): pick is typeof pick & { playerId: number } =>
          pick.playerId != null,
      )
      .map((pick) => ({
        name: pick.playerName ?? "Unknown Player",
        leagueId: pick.leagueId,
        teamId: pick.teamId,
        proId: pick.playerId,
        position: pick.positions?.[0] ?? null,
      }));

    let syncedCount = 0;
    if (rosterRows.length > 0) {
      const insertedRosters = await tx
        .insert(players)
        .values(rosterRows)
        .onConflictDoNothing({
          target: [players.proId, players.leagueId],
        })
        .returning({ id: players.id });
      syncedCount = insertedRosters.length;
    }

    await tx
      .update(drafts)
      .set({ status: "completed" })
      .where(eq(drafts.id, activeDraft.id));

    let [nextDraft] = await tx
      .select()
      .from(drafts)
      .where(
        and(
          eq(drafts.leagueId, leagueId),
          eq(drafts.draftYear, nextDraftYear),
        ),
      )
      .limit(1);

    if (!nextDraft) {
      const [inserted] = await tx
        .insert(drafts)
        .values({
          leagueId,
          draftYear: nextDraftYear,
          status: "setup",
        })
        .returning();
      nextDraft = inserted;
    }

    if (nextDraft) {
      const [prevSettings] = await tx
        .select()
        .from(draftSettings)
        .where(eq(draftSettings.draftId, activeDraft.id))
        .limit(1);

      const [existingSettings] = await tx
        .select({ id: draftSettings.id })
        .from(draftSettings)
        .where(eq(draftSettings.draftId, nextDraft.id))
        .limit(1);

      if (prevSettings && !existingSettings) {
        const nextStartDate = new Date(prevSettings.startDate);
        nextStartDate.setFullYear(nextDraftYear);

        await tx.insert(draftSettings).values({
          leagueId,
          draftId: nextDraft.id,
          draftStartDate: nextStartDate,
          draftStartTime: prevSettings.draftStartTime,
          startDate: nextStartDate,
          draftType: prevSettings.draftType,
          snakeDraft: prevSettings.snakeDraft,
          pickDuration: prevSettings.pickDuration,
          overnightPauseEnable: prevSettings.overnightPauseEnable,
          pauseStartTime: prevSettings.pauseStartTime,
          pauseEndTime: prevSettings.pauseEndTime,
        });
      }
    }

    return { syncedCount, nextDraftId: nextDraft?.id };
  });

  return {
    status: "success",
    message: `Season concluded. ${result.syncedCount} drafted players added to team rosters. ${nextDraftYear} draft provisioned in Setup mode.`,
    completedDraftId: activeDraft.id,
    nextDraftId: result.nextDraftId,
    nextDraftYear,
    syncedPlayersCount: result.syncedCount,
  };
}
