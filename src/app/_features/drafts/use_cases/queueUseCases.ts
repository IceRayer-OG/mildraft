import "server-only";

import { requireAuth } from "~/lib/auth";
import { type QueuePlayers, type DraftablePlayers } from "../utils/draft";
import {
  postPlayerToQueue,
  deletePlayerFromQueue,
  getMyQueuePlayers,
  updateQueueOrder,
  getQueueCount,
} from "../database/queueQueries";
import {
  getTeamSettings,
  updateTeamSettings,
} from "~/app/_features/team/database/queries";
import { checkUserCanPick } from "../database/queries";
import { executeAutoDraftPickUseCase } from "./draftUseCases";

export async function getMyQueueUseCase(): Promise<QueuePlayers[]> {
  const userId = await requireAuth();
  const myQueue = await getMyQueuePlayers(userId);
  if (!myQueue) {
    throw new Error("Error getting draft queue");
  }
  return myQueue as QueuePlayers[];
}

export async function addPlayerToQueueUseCase(playerToQueue: DraftablePlayers) {
  const userId = await requireAuth();
  try {
    await postPlayerToQueue(playerToQueue.id, userId);
  } catch (error) {
    console.log(error);
    throw new Error("Error adding player to queue");
  }
}

export async function removePlayerFromQueueUseCase(
  playerToRemove: DraftablePlayers,
) {
  const userId = await requireAuth();
  try {
    await deletePlayerFromQueue(playerToRemove.id, userId);
  } catch (error) {
    console.log(error);
    throw new Error("Error removing player from queue");
  }
}

export async function updateMyQueueOrderUseCase(
  queueOrder: { playerId: number; rank: number }[],
) {
  const userId = await requireAuth();
  try {
    await updateQueueOrder(queueOrder, userId);
  } catch (error) {
    console.log("Error Updating Queue:", error);
    throw new Error("Error Updating Queue");
  }
}

export async function getMyAutoDraftSettingsUseCase() {
  const userId = await requireAuth();
  const team = await getTeamSettings(userId);
  const queueCount = await getQueueCount(userId);

  const autoDraftMode: "instant" | "safety_net" =
    team?.autoDraftMode === "safety_net" ? "safety_net" : "instant";

  return {
    autoDraftEnabled: Boolean(team?.autoDraftEnabled),
    autoDraftMode,
    queueCount,
    teamName: team?.name ?? "My Team",
  };
}

export async function updateMyAutoDraftSettingsUseCase({
  enabled,
  mode,
}: {
  enabled: boolean;
  mode?: "instant" | "safety_net";
}) {
  const userId = await requireAuth();
  const currentTeam = await getTeamSettings(userId);
  if (!currentTeam) throw new Error("Team not found for user");

  const newMode =
    mode ??
    (currentTeam.autoDraftMode === "safety_net" ? "safety_net" : "instant");

  await updateTeamSettings(
    {
      teamName: currentTeam.name,
      teamAbbreviation: currentTeam.abbreviation ?? "TM",
      teamLogo: undefined,
      autoDraftEnabled: enabled,
      autoDraftMode: newMode,
    },
    userId,
  );

  let immediatePickResult = null;
  if (enabled && newMode === "instant") {
    const userPick = await checkUserCanPick(userId);
    if (userPick) {
      immediatePickResult = await executeAutoDraftPickUseCase({
        pickId: userPick.pickId,
      });
    }
  }

  return {
    success: true,
    autoDraftEnabled: enabled,
    autoDraftMode: newMode,
    immediatePick: immediatePickResult,
  };
}
