import "server-only";
import { db } from "~/server/db";
import { eq, and, asc, inArray, sql } from "drizzle-orm";
import { queues, pros } from "~/server/db/schema";
import { requireActiveDraftId } from "./queries";

export async function getMyQueuePlayers(userId: string, draftId?: number) {
  const targetDraftId = draftId ?? (await requireActiveDraftId());

  const rows = await db
    .select({
      pro: pros,
    })
    .from(queues)
    .innerJoin(pros, eq(queues.playerId, pros.id))
    .where(and(eq(queues.userId, userId), eq(queues.draftId, targetDraftId)))
    .orderBy(asc(queues.queueRank), asc(queues.id));

  return rows.map((r) => r.pro);
}

export async function getQueuedPlayersForUser(
  userId: string,
  draftId?: number,
  limit = 25,
) {
  const targetDraftId = draftId ?? (await requireActiveDraftId());

  return db
    .select({
      id: pros.id,
      playerNumber: pros.playerNumber,
      playerFirstName: pros.playerFirstName,
      playerLastName: pros.playerLastName,
      playerName: pros.playerName,
      team: pros.team,
      position: pros.position,
      level: pros.level,
      age: pros.age,
      height: pros.height,
      weight: pros.weight,
      throws: pros.throws,
      bats: pros.bats,
      rank: pros.rank,
      teamRank: pros.teamRank,
      draftRank: pros.draftRank,
      eta: pros.eta,
      queueRank: queues.queueRank,
    })
    .from(queues)
    .innerJoin(pros, eq(queues.playerId, pros.id))
    .where(and(eq(queues.userId, userId), eq(queues.draftId, targetDraftId)))
    .orderBy(asc(queues.queueRank), asc(queues.id))
    .limit(limit);
}

export async function getTopQueuedPlayer(userId: string, draftId?: number) {
  const players = await getQueuedPlayersForUser(userId, draftId, 1);
  return players[0] ?? null;
}

export async function getQueueCount(userId: string, draftId?: number) {
  const targetDraftId = draftId ?? (await requireActiveDraftId());
  const [result] = await db
    .select({ count: sql<number>`count(*)` })
    .from(queues)
    .where(and(eq(queues.userId, userId), eq(queues.draftId, targetDraftId)));

  return Number(result?.count ?? 0);
}

export async function postPlayerToQueue(
  prosId: number,
  userId: string,
  draftId?: number,
) {
  const targetDraftId = draftId ?? (await requireActiveDraftId());

  await db.transaction(async (tx) => {
    const [maxRank] = await tx
      .select({
        max: sql<number>`COALESCE(MAX(${queues.queueRank}), -1)`,
      })
      .from(queues)
      .where(and(eq(queues.userId, userId), eq(queues.draftId, targetDraftId)));

    const nextRank = Number(maxRank?.max ?? -1) + 1;

    await tx
      .insert(queues)
      .values({
        leagueId: 1,
        playerId: prosId,
        userId,
        draftId: targetDraftId,
        queueRank: nextRank,
      })
      .onConflictDoNothing();
  });
}

export async function deletePlayerFromQueue(
  playerId: number,
  userId: string,
  draftId?: number,
) {
  const targetDraftId = draftId ?? (await requireActiveDraftId());
  await db
    .delete(queues)
    .where(
      and(
        eq(queues.playerId, playerId),
        eq(queues.userId, userId),
        eq(queues.draftId, targetDraftId),
      ),
    );
}

export async function deletePlayerFromQueues(
  playerId: number,
  draftId?: number,
) {
  const targetDraftId = draftId ?? (await requireActiveDraftId());
  await db
    .delete(queues)
    .where(
      and(eq(queues.playerId, playerId), eq(queues.draftId, targetDraftId)),
    );
}

export async function updateQueueOrder(
  queueOrder: { rank: number; playerId: number }[],
  userId: string,
  draftId?: number,
) {
  const validItems = queueOrder.filter(
    (item) =>
      item &&
      typeof item.rank === "number" &&
      typeof item.playerId === "number",
  );
  if (validItems.length === 0) return;

  const targetDraftId = draftId ?? (await requireActiveDraftId());
  const playerIds = validItems.map((i) => i.playerId);
  const caseChunks = validItems.map(
    (item) => sql`WHEN ${queues.playerId} = ${item.playerId} THEN ${item.rank}::integer`,
  );

  await db.transaction(async (tx) => {
    await tx
      .update(queues)
      .set({
        queueRank: sql`CASE ${sql.join(caseChunks, sql` `)} ELSE ${queues.queueRank} END`,
      })
      .where(
        and(
          eq(queues.userId, userId),
          eq(queues.draftId, targetDraftId),
          inArray(queues.playerId, playerIds),
        ),
      );
  });
}
