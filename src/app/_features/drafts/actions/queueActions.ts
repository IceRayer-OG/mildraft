"use server";

import { revalidatePath } from "next/cache";

import {
  autoDraftSettingsInputSchema,
  playerActionInputSchema,
  reorderQueueSchema,
  type DraftablePlayers,
} from "~/app/_features/drafts/utils/draft";
import {
  getMyQueueUseCase,
  addPlayerToQueueUseCase,
  removePlayerFromQueueUseCase,
  updateMyQueueOrderUseCase,
  getMyAutoDraftSettingsUseCase,
  updateMyAutoDraftSettingsUseCase,
} from "../use_cases/queueUseCases";

export async function getMyQueueAction() {
  return getMyQueueUseCase();
}

export async function updateMyQueueOrderAction(
  queueOrder: { playerId: number; rank: number }[],
) {
  const parsedOrder = reorderQueueSchema.parse(queueOrder);
  await updateMyQueueOrderUseCase(parsedOrder);
  revalidatePath("/league/draft");
}

export async function addPlayerToQueueAction(playerToDraft: DraftablePlayers) {
  const parsed = playerActionInputSchema.parse(playerToDraft);
  await addPlayerToQueueUseCase({
    ...playerToDraft,
    id: parsed.id,
    playerName: parsed.playerName,
  });
  revalidatePath("/league/draft");
}

export async function removePlayerFromQueueAction(
  playerToRemove: DraftablePlayers,
) {
  const parsed = playerActionInputSchema.parse(playerToRemove);
  await removePlayerFromQueueUseCase({
    ...playerToRemove,
    id: parsed.id,
    playerName: parsed.playerName,
  });
  revalidatePath("/league/draft");
}

export async function getMyAutoDraftSettingsAction() {
  return getMyAutoDraftSettingsUseCase();
}

export async function updateMyAutoDraftSettingsAction(options: {
  enabled: boolean;
  mode?: "instant" | "safety_net";
}) {
  const parsed = autoDraftSettingsInputSchema.parse(options);
  const result = await updateMyAutoDraftSettingsUseCase(parsed);
  revalidatePath("/league/draft");
  revalidatePath("/league/team/[teamId]", "page");
  return result;
}
