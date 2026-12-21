import "server-only";
import { db } from "~/server/db";
import {
  eq,
  and,
  asc,
  ne,
  or,
  sql,
  desc,
  inArray,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import {
  draftOrders,
  draftPicks,
  drafts,
  pros,
  queues,
  teams,
} from "~/server/db/schema";
import type {
  DraftOrderEntry,
  DraftOrderSlotInput,
  StagedDraftPick,
} from "../utils/draft";

export async function getActiveDraft(leagueId = 1) {
  const [activeDraft] = await db
    .select()
    .from(drafts)
    .where(and(eq(drafts.leagueId, leagueId), ne(drafts.status, "completed")))
    .orderBy(desc(drafts.draftYear))
    .limit(1);

  if (activeDraft) return activeDraft;

  const [latestDraft] = await db
    .select()
    .from(drafts)
    .where(eq(drafts.leagueId, leagueId))
    .orderBy(desc(drafts.draftYear))
    .limit(1);

  return latestDraft ?? null;
}

export async function requireActiveDraftId(leagueId = 1): Promise<number> {
  const draft = await getActiveDraft(leagueId);
  if (!draft) {
    throw new Error(`No draft configured for league ${leagueId}`);
  }
  return draft.id;
}

export async function getAllDrafts(leagueId = 1) {
  return db
    .select()
    .from(drafts)
    .where(eq(drafts.leagueId, leagueId))
    .orderBy(desc(drafts.draftYear));
}

export async function getDraftPicks(draftId?: number) {
  const targetDraftId = draftId ?? (await requireActiveDraftId());
  const originalTeams = alias(teams, "originalTeam");
  return db
    .select({
      draft_pick: draftPicks,
      team: teams,
      originalTeam: {
        id: originalTeams.id,
        name: originalTeams.name,
        abbreviation: originalTeams.abbreviation,
      },
    })
    .from(draftPicks)
    .where(
      and(eq(draftPicks.draftId, targetDraftId), ne(draftPicks.pickMade, true)),
    )
    .orderBy(asc(draftPicks.pickNumber))
    .leftJoin(teams, eq(draftPicks.teamId, teams.id))
    .leftJoin(originalTeams, eq(draftPicks.originalTeamId, originalTeams.id));
}

export async function checkUserCanPick(userId: string, draftId?: number) {
  const targetDraftId = draftId ?? (await requireActiveDraftId());
  const conditions = [
    eq(teams.ownerId, userId),
    eq(draftPicks.draftId, targetDraftId),
    eq(draftPicks.pickMade, false),
    or(
      eq(draftPicks.status, "overdue"),
      eq(draftPicks.status, "on the clock"),
    ),
  ];

  const [pickNumber] = await db
    .select({
      pickId: draftPicks.id,
      pickNumber: draftPicks.pickNumber,
      draftId: draftPicks.draftId,
      leagueId: draftPicks.leagueId,
      teamName: teams.name,
      pickStatus: draftPicks.status,
    })
    .from(draftPicks)
    .where(and(...conditions))
    .orderBy(asc(draftPicks.pickNumber))
    .limit(1)
    .leftJoin(teams, eq(draftPicks.teamId, teams.id));

  return pickNumber;
}

export async function getCurrentDraftPick(draftId?: number) {
  const targetDraftId = draftId ?? (await requireActiveDraftId());
  const [currentPick] = await db
    .select()
    .from(draftPicks)
    .where(
      and(
        eq(draftPicks.draftId, targetDraftId),
        eq(draftPicks.status, "on the clock"),
      ),
    )
    .orderBy(asc(draftPicks.pickNumber))
    .limit(1)
    .leftJoin(teams, eq(draftPicks.teamId, teams.id));

  return currentPick ?? null;
}

export async function getNextDraftPick(draftId: number) {
  return db
    .select({
      pickId: draftPicks.id,
      pickNumber: draftPicks.pickNumber,
      teamName: teams.name,
    })
    .from(draftPicks)
    .where(
      and(
        eq(draftPicks.draftId, draftId),
        eq(draftPicks.status, "pending"),
      ),
    )
    .orderBy(asc(draftPicks.pickNumber))
    .limit(1)
    .leftJoin(teams, eq(draftPicks.teamId, teams.id));
}

export async function submitDraftPickTransaction({
  draftId,
  leagueId = 1,
  pickId,
  playerId,
}: {
  draftId: number;
  leagueId?: number;
  pickId: number;
  playerId: number;
}) {
  return db.transaction(async (tx) => {
    const [existingPick] = await tx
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

    if (existingPick) {
      return { ok: false as const, code: "ALREADY_DRAFTED" as const };
    }

    const updated = await tx
      .update(draftPicks)
      .set({
        playerId,
        isWriteIn: false,
        writeInName: null,
        leagueId,
        pickMade: true,
        status: "completed",
        isOnClock: false,
        completedAt: new Date(),
      })
      .where(
        and(
          eq(draftPicks.id, pickId),
          eq(draftPicks.draftId, draftId),
          eq(draftPicks.pickMade, false),
        ),
      )
      .returning({
        pickId: draftPicks.id,
        pickNumber: draftPicks.pickNumber,
      });

    if (!updated[0]) {
      return { ok: false as const, code: "PICK_ALREADY_COMPLETED" as const };
    }

    await tx
      .delete(queues)
      .where(and(eq(queues.playerId, playerId), eq(queues.draftId, draftId)));

    return { ok: true as const, pick: updated[0] };
  });
}

export async function submitWriteInPickTransaction({
  draftId,
  leagueId = 1,
  pickId,
  writeInName,
  normalizedName,
}: {
  draftId: number;
  leagueId?: number;
  pickId: number;
  writeInName: string;
  normalizedName: string;
}) {
  return db.transaction(async (tx) => {
    const [conflictWriteIn] = await tx
      .select({ id: draftPicks.id })
      .from(draftPicks)
      .where(
        and(
          eq(draftPicks.draftId, draftId),
          eq(draftPicks.pickMade, true),
          sql`translate(lower(${draftPicks.writeInName}), 'áéíóúüñ', 'aeiouun') = ${normalizedName}`,
        ),
      )
      .limit(1);

    if (conflictWriteIn) {
      return { ok: false as const, code: "ALREADY_DRAFTED" as const };
    }

    const updated = await tx
      .update(draftPicks)
      .set({
        leagueId,
        playerId: null,
        isWriteIn: true,
        writeInName,
        pickMade: true,
        status: "completed",
        isOnClock: false,
        completedAt: new Date(),
      })
      .where(
        and(
          eq(draftPicks.id, pickId),
          eq(draftPicks.draftId, draftId),
          eq(draftPicks.pickMade, false),
        ),
      )
      .returning({
        pickId: draftPicks.id,
        pickNumber: draftPicks.pickNumber,
      });

    if (!updated[0]) {
      return { ok: false as const, code: "PICK_ALREADY_COMPLETED" as const };
    }

    return { ok: true as const, pick: updated[0] };
  });
}

export async function getDraftPickEmails(leagueId = 1) {
  return db
    .select({ teamEmail: teams.email, teamName: teams.name })
    .from(teams)
    .where(eq(teams.leagueId, leagueId));
}

export async function undoDraftPick(draftPick: number, draftId: number) {
  const updated = await db
    .update(draftPicks)
    .set({
      playerId: null,
      isWriteIn: false,
      writeInName: null,
      pickMade: false,
      status: "overdue",
      isOnClock: false,
      completedAt: null,
    })
    .where(
      and(
        eq(draftPicks.pickNumber, draftPick),
        eq(draftPicks.draftId, draftId),
      ),
    )
    .returning({
      id: draftPicks.id,
      pickNumber: draftPicks.pickNumber,
    });

  if (!updated[0]) {
    throw new Error(`No pick #${draftPick} found in draft ${draftId}`);
  }

  return updated[0];
}

export async function getCompletedDraftPicks(draftId: number) {
  return db
    .select({
      pickNumber: draftPicks.pickNumber,
      playerName: sql<string>`COALESCE(${pros.playerName}, ${draftPicks.writeInName})`.as(
        "player_name",
      ),
      position: pros.position,
      teamName: teams.name,
    })
    .from(draftPicks)
    .where(and(eq(draftPicks.pickMade, true), eq(draftPicks.draftId, draftId)))
    .leftJoin(pros, eq(draftPicks.playerId, pros.id))
    .leftJoin(teams, eq(draftPicks.teamId, teams.id))
    .orderBy(desc(draftPicks.pickNumber));
}

export async function getTeamIdByName(teamName: string, leagueId = 1) {
  const [team] = await db
    .select({ id: teams.id })
    .from(teams)
    .where(and(eq(teams.name, teamName), eq(teams.leagueId, leagueId)))
    .limit(1);

  if (!team) throw new Error("Team not found");
  return team.id;
}

export async function insertNewDraftPick(
  draftId: number,
  teamName: string,
  leagueId = 1,
) {
  await db.transaction(async (tx) => {
    const [team] = await tx
      .select({ id: teams.id })
      .from(teams)
      .where(and(eq(teams.name, teamName), eq(teams.leagueId, leagueId)))
      .limit(1);

    if (!team) throw new Error("Team not found");

    const [maxPick] = await tx
      .select({ max: sql<number>`COALESCE(MAX(${draftPicks.pickNumber}), 0)` })
      .from(draftPicks)
      .where(eq(draftPicks.draftId, draftId));

    const nextPickNumber = Number(maxPick?.max ?? 0) + 1;

    await tx.insert(draftPicks).values({
      leagueId,
      draftId,
      teamId: team.id,
      originalTeamId: team.id,
      pickNumber: nextPickNumber,
    });
  });

  return teamName;
}

export async function getDraftOrder(
  draftId: number,
): Promise<DraftOrderEntry[]> {
  return db
    .select({
      id: draftOrders.id,
      draftId: draftOrders.draftId,
      leagueId: draftOrders.leagueId,
      teamId: draftOrders.teamId,
      slotNumber: draftOrders.slotNumber,
      pickCount: draftOrders.pickCount,
      teamName: teams.name,
      teamAbbreviation: teams.abbreviation,
    })
    .from(draftOrders)
    .innerJoin(teams, eq(draftOrders.teamId, teams.id))
    .where(eq(draftOrders.draftId, draftId))
    .orderBy(asc(draftOrders.slotNumber));
}

export async function saveDraftOrderTransaction(
  draftId: number,
  slots: DraftOrderSlotInput[],
) {
  return db.transaction(async (tx) => {
    const [draft] = await tx
      .select({ id: drafts.id, leagueId: drafts.leagueId, status: drafts.status })
      .from(drafts)
      .where(eq(drafts.id, draftId))
      .limit(1);

    if (!draft || !draft.leagueId) {
      throw new Error("Draft not found");
    }
    if (draft.status !== "setup") {
      throw new Error("Draft order can only be changed while draft is in setup");
    }

    const teamIds = slots.map((s) => s.teamId);
    const uniqueTeamIds = new Set(teamIds);
    const uniqueSlots = new Set(slots.map((s) => s.slotNumber));
    if (uniqueTeamIds.size !== slots.length || uniqueSlots.size !== slots.length) {
      throw new Error("Duplicate team or slot number in draft order");
    }

    const validTeams = await tx
      .select({ id: teams.id })
      .from(teams)
      .where(and(eq(teams.leagueId, draft.leagueId), inArray(teams.id, teamIds)));

    if (validTeams.length !== teamIds.length) {
      throw new Error("One or more teams do not belong to this league");
    }

    await tx.delete(draftOrders).where(eq(draftOrders.draftId, draftId));

    const rows = slots.map((slot) => ({
      leagueId: draft.leagueId!,
      draftId,
      teamId: slot.teamId,
      slotNumber: slot.slotNumber,
      pickCount: slot.pickCount ?? null,
    }));

    return tx.insert(draftOrders).values(rows).returning();
  });
}

export async function createDraftPicksTransaction(
  draftId: number,
  picks: StagedDraftPick[],
) {
  return db.transaction(async (tx) => {
    const [draft] = await tx
      .select({ id: drafts.id, leagueId: drafts.leagueId, status: drafts.status })
      .from(drafts)
      .where(eq(drafts.id, draftId))
      .limit(1);

    if (!draft || !draft.leagueId) {
      throw new Error("Draft not found");
    }
    if (draft.status !== "setup") {
      throw new Error("Picks can only be generated while draft is in setup");
    }

    const [completedPick] = await tx
      .select({ id: draftPicks.id })
      .from(draftPicks)
      .where(
        and(eq(draftPicks.draftId, draftId), eq(draftPicks.pickMade, true)),
      )
      .limit(1);

    if (completedPick) {
      throw new Error("Cannot regenerate picks after picks have been made");
    }

    const teamIds = Array.from(
      new Set(picks.flatMap((p) => [p.teamId, p.originalTeamId])),
    );
    const validTeams = await tx
      .select({ id: teams.id })
      .from(teams)
      .where(and(eq(teams.leagueId, draft.leagueId), inArray(teams.id, teamIds)));

    if (validTeams.length !== teamIds.length) {
      throw new Error("One or more teams do not belong to this league");
    }

    await tx.delete(draftPicks).where(eq(draftPicks.draftId, draftId));

    const sortedPicks = [...picks].sort((a, b) => a.pickNumber - b.pickNumber);
    const rows = sortedPicks.map((pick, idx) => ({
      leagueId: draft.leagueId!,
      draftId,
      pickNumber: idx + 1,
      round: pick.round ?? null,
      teamId: pick.teamId,
      originalTeamId: pick.originalTeamId,
    }));

    return tx.insert(draftPicks).values(rows).returning();
  });
}

export async function reassignDraftPickTeam(
  draftId: number,
  pickId: number,
  newTeamId: number,
) {
  return db.transaction(async (tx) => {
    const [pick] = await tx
      .select({
        id: draftPicks.id,
        leagueId: draftPicks.leagueId,
        pickMade: draftPicks.pickMade,
      })
      .from(draftPicks)
      .where(and(eq(draftPicks.id, pickId), eq(draftPicks.draftId, draftId)))
      .limit(1);

    if (!pick) {
      throw new Error("Draft pick not found");
    }
    if (pick.pickMade) {
      throw new Error("Cannot trade a pick that has already been made");
    }

    const [newTeam] = await tx
      .select({ id: teams.id, name: teams.name })
      .from(teams)
      .where(and(eq(teams.id, newTeamId), eq(teams.leagueId, pick.leagueId)))
      .limit(1);

    if (!newTeam) {
      throw new Error("Target team not found in this league");
    }

    await tx
      .update(draftPicks)
      .set({ teamId: newTeamId })
      .where(eq(draftPicks.id, pickId));

    return newTeam.name;
  });
}

export async function deleteDraftPickAndRenumber(
  draftId: number,
  pickId: number,
) {
  return db.transaction(async (tx) => {
    const [draft] = await tx
      .select({ status: drafts.status })
      .from(drafts)
      .where(eq(drafts.id, draftId))
      .limit(1);

    if (!draft || draft.status !== "setup") {
      throw new Error("Picks can only be deleted while draft is in setup");
    }

    const [target] = await tx
      .select({ id: draftPicks.id, pickMade: draftPicks.pickMade })
      .from(draftPicks)
      .where(and(eq(draftPicks.id, pickId), eq(draftPicks.draftId, draftId)))
      .limit(1);

    if (!target) {
      throw new Error("Draft pick not found");
    }
    if (target.pickMade) {
      throw new Error("Cannot delete a completed pick");
    }

    await tx.delete(draftPicks).where(eq(draftPicks.id, pickId));

    const remaining = await tx
      .select({ id: draftPicks.id })
      .from(draftPicks)
      .where(eq(draftPicks.draftId, draftId))
      .orderBy(asc(draftPicks.pickNumber));

    // Two-pass renumbering avoids transient collisions on unique (draftId, pickNumber).
    for (let i = 0; i < remaining.length; i++) {
      await tx
        .update(draftPicks)
        .set({ pickNumber: -(i + 1) })
        .where(eq(draftPicks.id, remaining[i]!.id));
    }
    for (let i = 0; i < remaining.length; i++) {
      await tx
        .update(draftPicks)
        .set({ pickNumber: i + 1 })
        .where(eq(draftPicks.id, remaining[i]!.id));
    }
  });
}
