import "server-only";

import { revalidatePath } from "next/cache";
import { auth } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";

import { checkCommissionerAuthorization } from "~/lib/auth";
import { normalizeDiacritics } from "~/lib/utils";
import { db } from "~/server/db";
import { pros } from "~/server/db/schema";
import {
  type DraftOrderEntry,
  type DraftOrderSlotInput,
  type DraftResults,
  type CompletedDraftPicks,
  type DraftablePlayers,
  type QueueDraftPick,
  type StagedDraftPick,
} from "../utils/draft";
import {
  getDraftOrder,
  getDraftPicks,
  saveDraftOrderTransaction,
  createDraftPicksTransaction,
  reassignDraftPickTeam,
  deleteDraftPickAndRenumber,
  submitDraftPickTransaction,
  submitWriteInPickTransaction,
  undoDraftPick,
  getCompletedDraftPicks,
  insertNewDraftPick,
  getCurrentDraftPick,
  getNextDraftPick,
  checkUserCanPick,
  requireActiveDraftId,
} from "../database/queries";
import {
  deletePlayerFromQueues,
  getQueuedPlayersForUser,
} from "../database/queueQueries";
import {
  checkWriteInNameAvailable,
  checkPlayerAlreadyDrafted,
  getDraftResults,
  startPickClock,
  getFirstDraftPick,
  updateDraftPickOverdue,
  getPickWithTeamDetails,
} from "../database/draftPickQueries";
import { getDraftablePlayers } from "../database/draftPalyersQueries";
import { inngest } from "~/inngest/client";
import { triggerDraftEvent } from "~/server/pusher/server";
import { sendPickMadeEmail } from "~/app/_features/emails/use_cases/sendUseCases";

async function checkAuthorization() {
  const user = await auth();
  if (!user.userId) throw new Error("Not logged in");
  return user;
}

export async function startDraftPickClockUseCase(
  pickId: number,
  startPickAt: Date,
  deadLine: Date,
  draftId?: number,
) {
  const pickData = await startPickClock(pickId, startPickAt, deadLine, draftId);
  if (!pickData?.endsAt) throw new Error("No pick info");

  await triggerDraftEvent(pickData.draftId, "turn-started", {
    pickId: pickData.pickId,
    pickNumber: pickData.pickNumber,
    teamName: pickData.teamName,
    clockEndsAt: deadLine.toISOString(),
  });

  return pickData.endsAt;
}

export async function markDraftPickOverdueUseCase(
  pickId: number,
  draftId?: number,
) {
  const pickData = await updateDraftPickOverdue(pickId);
  if (pickData) {
    const targetDraftId =
      pickData.draftId ?? draftId ?? (await requireActiveDraftId());
    await triggerDraftEvent(targetDraftId, "pick-overdue", {
      pickId,
      pickNumber: pickData.pickNumber,
      teamName: pickData.teamName ?? "Unknown Team",
    });
  }
  return pickData;
}

export async function getFirstDraftPickUseCase(draftId?: number) {
  const targetDraftId = draftId ?? (await requireActiveDraftId());
  return getFirstDraftPick(targetDraftId);
}

export async function getCurrentDraftPickUseCase(draftId?: number) {
  return getCurrentDraftPick(draftId);
}

export async function getNextDraftPickUseCase(draftId?: number) {
  const targetDraftId = draftId ?? (await requireActiveDraftId());
  return getNextDraftPick(targetDraftId);
}

async function notifyAndAdvanceAfterPick({
  effectiveDraftId,
  leagueId,
  pickId,
  pickNumber,
  pickStatus,
  teamName,
  playerId,
  playerName,
  isWriteIn = false,
  skipCancelEvent = false,
  skipTurnAdvanceEvent = false,
}: {
  effectiveDraftId: number;
  leagueId: number;
  pickId: number;
  pickNumber: number;
  pickStatus: "pending" | "on the clock" | "overdue" | "completed";
  teamName: string;
  playerId?: number;
  playerName: string;
  isWriteIn?: boolean;
  skipCancelEvent?: boolean;
  skipTurnAdvanceEvent?: boolean;
}) {
  if (!skipCancelEvent) {
    await inngest.send({
      name: "draft/pick.submitted",
      data: { pickId, draftId: effectiveDraftId },
    });
  }

  let nextPickTeamName: string | null | undefined;
  let nextPickId: number | undefined;

  if (pickStatus === "on the clock") {
    const [nextPick] = await getNextDraftPick(effectiveDraftId);
    if (nextPick) {
      nextPickTeamName = nextPick.teamName;
      nextPickId = nextPick.pickId;
      if (!skipTurnAdvanceEvent) {
        await inngest.send({
          name: "draft/turn.started",
          data: {
            pickId: nextPick.pickId,
            draftId: effectiveDraftId,
            leagueId,
            turnToken: crypto.randomUUID(),
          },
        });
      }
    }

    try {
      await sendDraftPickEmail(
        pickNumber,
        teamName,
        playerName,
        nextPick?.teamName ?? "None (Draft Complete)",
      );
    } catch (emailErr) {
      console.error("ERROR: Failed sending draft pick email:", emailErr);
    }
  } else {
    const currentPick = await getCurrentDraftPick(effectiveDraftId);
    nextPickTeamName = currentPick?.team?.name;

    try {
      await sendDraftPickEmail(
        pickNumber,
        teamName,
        playerName,
        currentPick?.team?.name ?? "None (Draft Complete)",
      );
    } catch (emailErr) {
      console.error("ERROR: Failed sending overdue draft pick email:", emailErr);
    }
  }

  await triggerDraftEvent(effectiveDraftId, "pick-made", {
    pickNumber,
    teamName,
    playerId,
    playerName,
    isWriteIn,
    nextPickTeamName: nextPickTeamName ?? "None",
    nextPickId,
  });

  return { nextPickId, nextPickTeamName };
}

export async function draftPlayerUseCase(playerToDraft: DraftablePlayers) {
  const response = {
    status: "",
    message: "",
  };

  const user = await checkAuthorization();
  if (!user.userId) {
    return { status: "Error", message: "User is not authenticated" };
  }

  const userPick = await checkUserCanPick(user.userId);
  if (!userPick) {
    return { status: "Error", message: "User is not on the clock" };
  }

  const effectiveDraftId = userPick.draftId;
  const effectiveLeagueId = userPick.leagueId ?? 1;

  const [proPlayer] = await db
    .select({ id: pros.id, playerName: pros.playerName })
    .from(pros)
    .where(eq(pros.id, playerToDraft.id))
    .limit(1);

  if (!proPlayer?.playerName) {
    return { status: "Error", message: "Selected prospect does not exist" };
  }

  const canonicalPlayerName = proPlayer.playerName;

  const alreadyDrafted = await checkPlayerAlreadyDrafted(
    proPlayer.id,
    effectiveDraftId,
  );
  if (alreadyDrafted) {
    return {
      status: "Error",
      message: `${canonicalPlayerName} has already been drafted`,
    };
  }

  try {
    const txResult = await submitDraftPickTransaction({
      draftId: effectiveDraftId,
      leagueId: effectiveLeagueId,
      pickId: userPick.pickId,
      playerId: proPlayer.id,
    });

    if (!txResult.ok) {
      return {
        status: "Error",
        message:
          txResult.code === "ALREADY_DRAFTED"
            ? `${canonicalPlayerName} has already been drafted`
            : "This pick was already submitted",
      };
    }

    response.status = "Success";
    response.message = `${canonicalPlayerName} selected`;
  } catch (error) {
    console.error("ERROR: Drafting player failed:", error);
    return { status: "Error", message: "Error making pick" };
  }

  await notifyAndAdvanceAfterPick({
    effectiveDraftId,
    leagueId: effectiveLeagueId,
    pickId: userPick.pickId,
    pickNumber: userPick.pickNumber,
    pickStatus: userPick.pickStatus,
    teamName: userPick.teamName ?? "Unknown Team",
    playerId: proPlayer.id,
    playerName: canonicalPlayerName,
    isWriteIn: false,
  });

  return response;
}

export async function draftWriteInPlayerUseCase(playerToDraft: string) {
  const trimmedName = playerToDraft.trim();
  const user = await checkAuthorization();
  if (!user.userId) {
    return { status: "Error", message: "User is not authenticated" };
  }

  const userPick = await checkUserCanPick(user.userId);
  if (!userPick) {
    return { status: "Error", message: "User is not on the clock" };
  }

  const effectiveDraftId = userPick.draftId;
  const effectiveLeagueId = userPick.leagueId ?? 1;

  const availability = await checkWriteInNameAvailable(
    trimmedName,
    effectiveDraftId,
    effectiveLeagueId,
  );
  if (!availability.available) {
    return {
      status: "Error",
      message: availability.reason ?? `${trimmedName} is not available`,
    };
  }

  try {
    const txResult = await submitWriteInPickTransaction({
      draftId: effectiveDraftId,
      leagueId: effectiveLeagueId,
      pickId: userPick.pickId,
      writeInName: trimmedName,
      normalizedName: normalizeDiacritics(trimmedName),
    });

    if (!txResult.ok) {
      return {
        status: "Error",
        message:
          txResult.code === "ALREADY_DRAFTED"
            ? `${trimmedName} has already been drafted`
            : "This pick was already submitted",
      };
    }
  } catch (error) {
    console.error("ERROR: Failed to draft write-in player:", error);
    return { status: "Error", message: `Failed to draft ${trimmedName}` };
  }

  await notifyAndAdvanceAfterPick({
    effectiveDraftId,
    leagueId: effectiveLeagueId,
    pickId: userPick.pickId,
    pickNumber: userPick.pickNumber,
    pickStatus: userPick.pickStatus,
    teamName: userPick.teamName ?? "Unknown Team",
    playerName: trimmedName,
    isWriteIn: true,
  });

  return {
    status: "Success",
    message: `${trimmedName} drafted successfully`,
  };
}

async function sendDraftPickEmail(
  pickNumber: number,
  teamName: string,
  playerName: string,
  nextPickTeamName: string,
) {
  return sendPickMadeEmail({
    pickNumber,
    teamName,
    playerName,
    pickingTeam: nextPickTeamName,
  });
}

export async function getDraftablePlayersUseCase(
  draftId?: number,
): Promise<DraftablePlayers[]> {
  const draftablePlayers = await getDraftablePlayers(draftId);
  if (!draftablePlayers) {
    throw new Error("Error getting draft players");
  }
  return draftablePlayers as DraftablePlayers[];
}

export async function getDraftPicksListUseCase(
  draftId?: number,
): Promise<QueueDraftPick[]> {
  const targetDraftId = draftId ?? (await requireActiveDraftId());
  const draftPickQueueData = await getDraftPicks(targetDraftId);
  if (!draftPickQueueData) {
    throw new Error("Error getting draft pick queue");
  }
  return draftPickQueueData as QueueDraftPick[];
}

export async function getCompletedDraftPicksUseCase(
  draftId?: number,
): Promise<CompletedDraftPicks[]> {
  await checkAuthorization();
  const targetDraftId = draftId ?? (await requireActiveDraftId());
  const draftedPlayers = await getCompletedDraftPicks(targetDraftId);
  if (!draftedPlayers) {
    throw new Error("No players drafted yet");
  }
  return draftedPlayers as CompletedDraftPicks[];
}

export async function undoDraftPickUseCase(
  draftPickToUndo: number,
  draftId?: number,
) {
  await checkCommissionerAuthorization();
  const targetDraftId = draftId ?? (await requireActiveDraftId());
  await undoDraftPick(draftPickToUndo, targetDraftId);
}

export async function addNewDraftPickUseCase(
  teamName: string,
  draftId?: number,
) {
  await checkCommissionerAuthorization();
  const targetDraftId = draftId ?? (await requireActiveDraftId());
  return insertNewDraftPick(targetDraftId, teamName);
}

export async function getDraftOrderUseCase(
  draftId?: number,
): Promise<DraftOrderEntry[]> {
  const targetDraftId = draftId ?? (await requireActiveDraftId());
  return getDraftOrder(targetDraftId);
}

export async function saveDraftOrderUseCase(
  slots: DraftOrderSlotInput[],
  draftId?: number,
) {
  await checkCommissionerAuthorization();
  const targetDraftId = draftId ?? (await requireActiveDraftId());
  return saveDraftOrderTransaction(targetDraftId, slots);
}

export async function createDraftPicksUseCase(
  picks: StagedDraftPick[],
  draftId?: number,
) {
  await checkCommissionerAuthorization();
  const targetDraftId = draftId ?? (await requireActiveDraftId());
  return createDraftPicksTransaction(targetDraftId, picks);
}

export async function tradeDraftPickUseCase(
  pickId: number,
  newTeamId: number,
  draftId?: number,
) {
  await checkCommissionerAuthorization();
  const targetDraftId = draftId ?? (await requireActiveDraftId());
  return reassignDraftPickTeam(targetDraftId, pickId, newTeamId);
}

export async function deleteDraftPickUseCase(
  pickId: number,
  draftId?: number,
) {
  await checkCommissionerAuthorization();
  const targetDraftId = draftId ?? (await requireActiveDraftId());
  return deleteDraftPickAndRenumber(targetDraftId, pickId);
}

export async function getDraftResultsUseCase(draftId: number) {
  const draftResults = await getDraftResults(draftId);
  if (!draftResults) {
    throw new Error("Error getting draft results");
  }
  return draftResults as DraftResults[];
}

export async function executeAutoDraftPickUseCase({
  pickId,
  draftId,
  skipCancelEvent = false,
  skipTurnAdvanceEvent = false,
}: {
  pickId: number;
  draftId?: number;
  skipCancelEvent?: boolean;
  skipTurnAdvanceEvent?: boolean;
}) {
  const pick = await getPickWithTeamDetails(pickId);
  if (!pick) {
    return { status: "Error" as const, message: "Draft pick not found" };
  }

  if (pick.pickMade) {
    return {
      status: "AlreadyPicked" as const,
      message: "Pick has already been made",
    };
  }

  if (!pick.ownerId) {
    return {
      status: "NoOwner" as const,
      message: "Team has no owner assigned",
    };
  }

  const effectiveDraftId =
    pick.draftId ?? draftId ?? (await requireActiveDraftId(pick.leagueId));
  const effectiveLeagueId = pick.leagueId ?? 1;

  const candidates = await getQueuedPlayersForUser(
    pick.ownerId,
    effectiveDraftId,
    50,
  );
  if (candidates.length === 0) {
    return {
      status: "NoQueuedPlayer" as const,
      message: "No queued players available",
    };
  }

  let selectedCandidate: (typeof candidates)[number] | null = null;

  for (const candidate of candidates) {
    try {
      const txResult = await submitDraftPickTransaction({
        draftId: effectiveDraftId,
        leagueId: effectiveLeagueId,
        pickId: pick.pickId,
        playerId: candidate.id,
      });

      if (!txResult.ok) {
        if (txResult.code === "ALREADY_DRAFTED") {
          await deletePlayerFromQueues(candidate.id, effectiveDraftId);
          continue;
        }
        return {
          status: "AlreadyPicked" as const,
          message: "Pick has already been made",
        };
      }

      selectedCandidate = candidate;
      break;
    } catch (err) {
      console.error("ERROR: Auto-draft candidate transaction failed:", err);
      return {
        status: "Error" as const,
        message: "Failed executing auto-draft pick",
      };
    }
  }

  if (!selectedCandidate) {
    return {
      status: "NoQueuedPlayer" as const,
      message: "All queued players were already drafted",
    };
  }

  const playerName = selectedCandidate.playerName ?? "Selected Player";

  const { nextPickId, nextPickTeamName } = await notifyAndAdvanceAfterPick({
    effectiveDraftId,
    leagueId: effectiveLeagueId,
    pickId: pick.pickId,
    pickNumber: pick.pickNumber,
    pickStatus: pick.status,
    teamName: pick.teamName ?? "Unknown Team",
    playerId: selectedCandidate.id,
    playerName,
    isWriteIn: false,
    skipCancelEvent,
    skipTurnAdvanceEvent,
  });

  revalidatePath("/league/draft");

  return {
    status: "Success" as const,
    message: `${playerName} auto-drafted for ${pick.teamName}`,
    playerId: selectedCandidate.id,
    playerName,
    draftId: effectiveDraftId,
    leagueId: effectiveLeagueId,
    nextPickId,
    nextPickTeamName,
  };
}
