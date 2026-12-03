import { eq } from "drizzle-orm";

import { calculateDeadline, getEffectiveStartTime } from "~/lib/date-utils";
import { db } from "~/server/db";
import { drafts } from "~/server/db/schema";
import { inngest } from "./client";

import { getDraftSettings } from "~/app/_features/leagues/database/queries";
import { getPickWithTeamDetails } from "~/app/_features/drafts/database/draftPickQueries";
import { requireActiveDraftId } from "~/app/_features/drafts/database/queries";
import { getTopQueuedPlayer } from "~/app/_features/drafts/database/queueQueries";

import {
  markDraftPickOverdueUseCase,
  startDraftPickClockUseCase,
  getNextDraftPickUseCase,
  getCurrentDraftPickUseCase,
  getFirstDraftPickUseCase,
  executeAutoDraftPickUseCase,
} from "~/app/_features/drafts/use_cases/draftUseCases";
import {
  sendDraftStartEmail,
  sendPickDeadlineEmail,
  sendPickTimeoutEmail,
} from "~/app/_features/emails/use_cases/sendUseCases";

export const draftStart = inngest.createFunction(
  {
    id: "draft-start",
    concurrency: {
      key: "event.data.draftId",
      limit: 1,
    },
    cancelOn: [
      {
        event: "draft/draftStart.changed",
        match: "data.draftId",
      },
    ],
  },
  { event: "draft/draft.start" },
  async ({ event, step }) => {
    await step.sleepUntil("wait-for-draft-start", event.data.draftStart);

    const startContext = await step.run("getting-first-pick", async () => {
      const leagueId = event.data.leagueId ?? 1;
      const draftId =
        event.data.draftId ?? (await requireActiveDraftId(leagueId));

      await db
        .update(drafts)
        .set({ status: "in_progress" })
        .where(eq(drafts.id, draftId));

      const firstPickData = await getFirstDraftPickUseCase(draftId);
      if (!firstPickData) throw new Error("No first Pick");

      return {
        draftId,
        leagueId,
        firstPick: firstPickData,
      };
    });

    await step.sendEvent("start-first-turn", {
      name: "draft/turn.started",
      data: {
        pickId: startContext.firstPick.pickId,
        draftId: startContext.draftId,
        leagueId: startContext.leagueId,
        turnToken: `start-${startContext.draftId}-${startContext.firstPick.pickId}`,
      },
    });

    if (startContext.firstPick.teamName) {
      const firstTeamName = startContext.firstPick.teamName;
      await step.run("send-draft-start-email", async () => {
        await sendDraftStartEmail(firstTeamName);
      });
    }

    return { message: `Draft started for ${event.data.leagueName}!` };
  },
);

export const handlePickTimer = inngest.createFunction(
  {
    id: "pick-timer",
    idempotency: 'String(event.data.pickId) + "-" + String(event.data.turnToken)',
    concurrency: {
      key: "event.data.draftId",
      limit: 1,
    },
    cancelOn: [
      {
        event: "draft/pick.submitted",
        match: "data.pickId",
      },
    ],
  },
  { event: "draft/turn.started" },
  async ({ event, step }) => {
    const { pickId } = event.data;

    const clockInit = await step.run("initialize-clock", async () => {
      const pick = await getPickWithTeamDetails(pickId);
      const resolvedLeagueId = pick?.leagueId ?? event.data.leagueId ?? 1;
      const resolvedDraftId =
        pick?.draftId ??
        event.data.draftId ??
        (await requireActiveDraftId(resolvedLeagueId));

      if (!pick || pick.pickMade) {
        return {
          alreadyPicked: true as const,
          deadline: null,
          draftId: resolvedDraftId,
          leagueId: resolvedLeagueId,
          instantAutoDraftEligible: false,
        };
      }

      const draft = await getDraftSettings({
        leagueId: resolvedLeagueId,
        draftId: resolvedDraftId,
      });
      const durationHours = draft.pickDuration ?? 1;
      const leagueTimezone = draft.timezone || "America/Los_Angeles";

      let pickStart = new Date();
      let deadline: Date;

      if (
        draft.draftPauseEnabled &&
        draft.draftPauseStartTime &&
        draft.draftPauseEndTime
      ) {
        const pauseHour = Number(
          draft.draftPauseStartTime.toString().split(":")[0],
        );
        const resumeHour = Number(
          draft.draftPauseEndTime.toString().split(":")[0],
        );

        pickStart = getEffectiveStartTime(
          pickStart,
          pauseHour,
          resumeHour,
          leagueTimezone,
        );
        deadline = calculateDeadline(
          pickStart,
          durationHours,
          pauseHour,
          resumeHour,
          leagueTimezone,
        );
      } else {
        deadline = new Date(
          pickStart.getTime() + durationHours * 60 * 60 * 1000,
        );
      }

      const updatedDeadline = await startDraftPickClockUseCase(
        pickId,
        pickStart,
        deadline,
        resolvedDraftId,
      );

      let instantAutoDraftEligible = false;
      if (
        pick.autoDraftEnabled &&
        (pick.autoDraftMode === "instant" || !pick.autoDraftMode) &&
        pick.ownerId
      ) {
        const topQueued = await getTopQueuedPlayer(
          pick.ownerId,
          resolvedDraftId,
        );
        instantAutoDraftEligible = Boolean(topQueued);
      }

      return {
        alreadyPicked: false as const,
        deadline: new Date(updatedDeadline).toISOString(),
        draftId: resolvedDraftId,
        leagueId: resolvedLeagueId,
        instantAutoDraftEligible,
      };
    });

    if (clockInit.alreadyPicked || !clockInit.deadline) {
      return { message: "Pick was already completed before timer initialized" };
    }

    if (clockInit.instantAutoDraftEligible) {
      await step.sleep("instant-autodraft-buffer", "10s");

      const autoPickResult = await step.run(
        "execute-instant-autodraft",
        async () => {
          return executeAutoDraftPickUseCase({
            pickId,
            draftId: clockInit.draftId,
            skipCancelEvent: true,
            skipTurnAdvanceEvent: true,
          });
        },
      );

      if (autoPickResult.status === "Success") {
        if (autoPickResult.nextPickId != null) {
          await step.sendEvent("advance-after-instant-autodraft", {
            name: "draft/turn.started",
            data: {
              pickId: autoPickResult.nextPickId,
              draftId: clockInit.draftId,
              leagueId: clockInit.leagueId,
              turnToken: `auto-${clockInit.draftId}-${autoPickResult.nextPickId}-${Date.now()}`,
            },
          });
        }

        return {
          message: "Instant auto-draft completed",
          result: autoPickResult,
        };
      }

      if (autoPickResult.status === "AlreadyPicked") {
        return {
          message: "Pick completed manually during auto-draft buffer",
          result: autoPickResult,
        };
      }
      // Otherwise (e.g. NoQueuedPlayer / Error), fall through to standard deadline timer so clock never stalls.
    }

    const pickReminder = await step.run("generate-reminder-time", async () => {
      const pickDate = new Date(clockInit.deadline);
      const reminderTime = new Date(pickDate.getTime() - 60 * 60 * 1000);
      const now = new Date();

      if (reminderTime.getTime() > now.getTime()) {
        return reminderTime.toISOString();
      }
      return null;
    });

    if (pickReminder) {
      await step.sleepUntil("pick-deadline-reminder", pickReminder);

      await step.run("send-pick-reminder-email", async () => {
        const currentPick = await getCurrentDraftPickUseCase(clockInit.draftId);
        if (
          currentPick?.draft_pick?.id === pickId &&
          currentPick.team?.name
        ) {
          await sendPickDeadlineEmail(
            currentPick.team.name,
            clockInit.draftId,
          );
        }
      });
    }

    await step.sleepUntil("wait-for-pick-deadline", clockInit.deadline);

    const timeoutState = await step.run("process-timeout-state", async () => {
      const pick = await getPickWithTeamDetails(pickId);
      if (!pick || pick.pickMade) {
        return {
          alreadyPicked: true,
          autoDraftHandled: false,
          nextPickId: null as number | null,
          emailProps: null,
        };
      }

      if (pick.autoDraftEnabled && pick.ownerId) {
        const autoPickResult = await executeAutoDraftPickUseCase({
          pickId,
          draftId: clockInit.draftId,
          skipCancelEvent: true,
          skipTurnAdvanceEvent: true,
        });
        if (autoPickResult.status === "Success") {
          return {
            alreadyPicked: false,
            autoDraftHandled: true,
            nextPickId: autoPickResult.nextPickId ?? null,
            emailProps: null,
          };
        }
        if (autoPickResult.status === "AlreadyPicked") {
          return {
            alreadyPicked: true,
            autoDraftHandled: false,
            nextPickId: null as number | null,
            emailProps: null,
          };
        }
      }

      const timedOutPick = await markDraftPickOverdueUseCase(
        pickId,
        clockInit.draftId,
      );
      const [nextPick] = await getNextDraftPickUseCase(clockInit.draftId);

      return {
        alreadyPicked: false,
        autoDraftHandled: false,
        nextPickId: nextPick?.pickId ?? null,
        emailProps: {
          pickNumber: timedOutPick?.pickNumber ?? 0,
          teamName: timedOutPick?.teamName ?? "Unknown Team",
          pickingTeam: nextPick?.teamName ?? "None (Draft Complete)",
        },
      };
    });

    if (
      !timeoutState.alreadyPicked &&
      !timeoutState.autoDraftHandled &&
      timeoutState.emailProps
    ) {
      const emailPayload = timeoutState.emailProps;
      await step.run("send-timeout-email", async () => {
        const email = await sendPickTimeoutEmail(emailPayload);
        if (email.error != null) {
          console.error("Pick timeout email error:", email.error);
        }
      });
    }

    if (timeoutState.nextPickId != null) {
      await step.sendEvent("advance-next-turn", {
        name: "draft/turn.started",
        data: {
          pickId: timeoutState.nextPickId,
          draftId: clockInit.draftId,
          leagueId: clockInit.leagueId,
          turnToken: `timeout-${clockInit.draftId}-${timeoutState.nextPickId}-${Date.now()}`,
        },
      });
    }

    return {
      message: timeoutState.autoDraftHandled
        ? "Safety-net auto-draft completed"
        : "Pick deadline processed",
    };
  },
);
