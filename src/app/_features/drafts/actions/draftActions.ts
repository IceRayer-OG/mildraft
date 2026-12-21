"use server";

import { revalidatePath } from "next/cache";

import { requireAuth } from "~/lib/auth";
import {
  draftPlayerUseCase,
  draftWriteInPlayerUseCase,
  getDraftablePlayersUseCase,
  getCompletedDraftPicksUseCase,
  getDraftPicksListUseCase,
  undoDraftPickUseCase,
  addNewDraftPickUseCase,
  getDraftOrderUseCase,
  saveDraftOrderUseCase,
  createDraftPicksUseCase,
  tradeDraftPickUseCase,
  deleteDraftPickUseCase,
  getDraftResultsUseCase,
} from "../use_cases/draftUseCases";
import {
  createDraftPicksInputSchema,
  deleteDraftPickInputSchema,
  optionalPositiveIntSchema,
  playerActionInputSchema,
  positiveIntSchema,
  saveDraftOrderInputSchema,
  tradeDraftPickInputSchema,
  writeInPlayerInputSchema,
  type CompletedDraftPicks,
  type DraftablePlayers,
  type DraftOrderSlotInput,
  type StagedDraftPick,
} from "../utils/draft";
import z from "zod";

const addNewDraftPickSchema = z.object({
  teamName: z.string().trim().min(1).max(256),
  draftId: optionalPositiveIntSchema,
});

export async function getDraftablePlayersAction(draftId?: number) {
  await requireAuth();
  const validDraftId = optionalPositiveIntSchema.parse(draftId);
  const draftablePlayers = await getDraftablePlayersUseCase(validDraftId);

  if (!draftablePlayers) {
    throw new Error("Error getting draft players");
  }
  return draftablePlayers;
}

export async function draftPlayerAction(
  previousState: { status: string; message: string },
  playerToDraft: DraftablePlayers,
) {
  const parsed = playerActionInputSchema.safeParse(playerToDraft);
  if (!parsed.success) {
    return {
      status: "Error",
      message: parsed.error.issues[0]?.message ?? "Invalid player selection",
    };
  }

  const response = await draftPlayerUseCase({
    ...playerToDraft,
    id: parsed.data.id,
    playerName: parsed.data.playerName,
  });

  revalidatePath("/league/draft");
  return response;
}

export async function draftWriteInPlayerAction(
  previousState: { status: string; message: string },
  formData: FormData,
) {
  const rawName = formData.get("writeInPlayerName");
  const parsed = writeInPlayerInputSchema.safeParse(
    typeof rawName === "string" ? rawName : "",
  );
  if (!parsed.success) {
    return {
      status: "Error",
      message: parsed.error.issues[0]?.message ?? "Invalid write-in player name",
    };
  }

  const response = await draftWriteInPlayerUseCase(parsed.data);
  revalidatePath("/league/draft");
  return response;
}

export async function getDraftPicksListAction(draftId?: number) {
  await requireAuth();
  const validDraftId = optionalPositiveIntSchema.parse(draftId);
  const draftPickQueue = await getDraftPicksListUseCase(validDraftId);
  if (!draftPickQueue) {
    throw new Error("Error getting draft pick queue");
  }

  return draftPickQueue;
}

export async function getCompleteDraftPicksAction(
  draftId?: number,
): Promise<CompletedDraftPicks[]> {
  await requireAuth();
  const validDraftId = optionalPositiveIntSchema.parse(draftId);
  return getCompletedDraftPicksUseCase(validDraftId);
}

export async function undoDraftPickAction(
  draftPickToUndo: number,
  draftId?: number,
) {
  const validPickNum = positiveIntSchema.parse(draftPickToUndo);
  const validDraftId = optionalPositiveIntSchema.parse(draftId);
  await undoDraftPickUseCase(validPickNum, validDraftId);
  revalidatePath("/league/draft");
}

export async function addNewDraftPickAction(teamName: string, draftId?: number) {
  const parsed = addNewDraftPickSchema.parse({ teamName, draftId });
  const teamSelected = await addNewDraftPickUseCase(
    parsed.teamName,
    parsed.draftId,
  );
  revalidatePath("/league/draft");
  return teamSelected;
}

export async function getDraftOrderAction(draftId?: number) {
  await requireAuth();
  const validDraftId = optionalPositiveIntSchema.parse(draftId);
  return getDraftOrderUseCase(validDraftId);
}

export async function saveDraftOrderAction(
  slots: DraftOrderSlotInput[],
  draftId?: number,
) {
  const parsed = saveDraftOrderInputSchema.parse({ slots, draftId });
  const saved = await saveDraftOrderUseCase(parsed.slots, parsed.draftId);
  revalidatePath("/league/draft");
  return saved;
}

export async function createDraftPicksAction(
  picks: StagedDraftPick[],
  draftId?: number,
) {
  const parsed = createDraftPicksInputSchema.parse({ picks, draftId });
  const created = await createDraftPicksUseCase(parsed.picks, parsed.draftId);
  revalidatePath("/league/draft");
  return created;
}

export async function tradeDraftPickAction(
  pickId: number,
  newTeamId: number,
  draftId?: number,
) {
  const parsed = tradeDraftPickInputSchema.parse({ pickId, newTeamId, draftId });
  const newTeamName = await tradeDraftPickUseCase(
    parsed.pickId,
    parsed.newTeamId,
    parsed.draftId,
  );
  revalidatePath("/league/draft");
  return newTeamName;
}

export async function deleteDraftPickAction(pickId: number, draftId?: number) {
  const parsed = deleteDraftPickInputSchema.parse({ pickId, draftId });
  await deleteDraftPickUseCase(parsed.pickId, parsed.draftId);
  revalidatePath("/league/draft");
}

export async function getDraftResultsAction(draftId: number) {
  await requireAuth();
  const validDraftId = positiveIntSchema.parse(draftId);
  return getDraftResultsUseCase(validDraftId);
}

export async function getActiveDraftAction(leagueId = 1) {
  await requireAuth();
  const validLeagueId = positiveIntSchema.parse(leagueId);
  const { getActiveDraft } = await import("../database/queries");
  return getActiveDraft(validLeagueId);
}

export async function getAllDraftsAction(leagueId = 1) {
  await requireAuth();
  const validLeagueId = positiveIntSchema.parse(leagueId);
  const { getAllDrafts } = await import("../database/queries");
  return getAllDrafts(validLeagueId);
}

export async function rolloverSeasonAction(leagueId = 1) {
  const validLeagueId = positiveIntSchema.parse(leagueId);
  const { rolloverSeasonUseCase } = await import(
    "../use_cases/seasonRolloverUseCase"
  );
  const result = await rolloverSeasonUseCase(validLeagueId);
  revalidatePath("/league");
  revalidatePath("/league/draft");
  return result;
}
