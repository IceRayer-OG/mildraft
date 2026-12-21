import { Suspense } from "react";
import { auth } from "@clerk/nextjs/server";
import { CheckCircle2, Clock } from "lucide-react";

// Global UI components
import { ScrollArea, ScrollBar } from "~/_components/ui/scroll-area";

// Feature components
import { WriteInDialog } from "~/app/_features/drafts/components/write-in-dialog";
import { QueueDrawer } from "~/app/_features/drafts/components/queue-drawer";
import { DraftDataTable } from "~/app/_features/drafts/components/draft-data-table";
import DraftQueueList from "~/app/_features/drafts/components/draft-picks-queue";
import { DraftOrderDialog } from "~/app/_features/drafts/components/DraftOrderDialog";
import DraftCountdownTimer, {
  PickCountdownTimer,
} from "~/app/_features/drafts/components/PickClockTimer";
import { DraftHistoryDialog } from "~/app/_features/drafts/components/DraftHistory";

// Server actions & auth
import {
  getDraftablePlayersAction,
  getDraftOrderAction,
  getDraftPicksListAction,
  getActiveDraftAction,
} from "~/app/_features/drafts/actions/draftActions";
import { getLeagueTeamsAction } from "~/app/_features/team/actions/teamActions";
import {
  getDraftDetailsAction,
  getDraftPageDetailsAction,
  getDraftSettingsAction,
} from "~/app/_features/leagues/actions/leagueActions";
import { isCommissionerUser } from "~/lib/auth";

export const dynamic = "force-dynamic";

export default async function DraftPage() {
  await auth.protect();

  const activeDraft = await getActiveDraftAction(1);
  if (!activeDraft) {
    throw new Error("No draft configured for this league");
  }

  const draftId = activeDraft.id;
  const leagueData = { leagueId: activeDraft.leagueId ?? 1, draftId };

  const [
    draftablePlayers,
    draftPicks,
    draftOrder,
    allTeams,
    userDraftDetails,
    draftSettings,
    draftDetails,
    isCommissioner,
  ] = await Promise.all([
    getDraftablePlayersAction(draftId),
    getDraftPicksListAction(draftId),
    getDraftOrderAction(draftId),
    getLeagueTeamsAction(),
    getDraftDetailsAction(leagueData),
    getDraftSettingsAction(leagueData),
    getDraftPageDetailsAction(leagueData),
    isCommissionerUser(),
  ]);

  const isDraftCompleted = activeDraft.status === "completed";
  const draftYear = activeDraft.draftYear ?? new Date().getFullYear();

  const currentPick = draftPicks?.find(
    (p) => p.draft_pick.status === "on the clock",
  );

  return (
    <div className="flex flex-col w-full min-h-screen gap-4 p-3 sm:p-4 pb-28 bg-linear-to-b from-(--bg-gradient-from) to-(--bg-gradient-to) text-foreground">
      {/* Top Header / Timer Bar */}
      <div className="flex flex-wrap w-full min-h-10 py-1 justify-center gap-2 sm:gap-6 rounded-md items-center text-xs sm:text-sm text-center">
        {isDraftCompleted ? (
          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-300 font-medium">
            <CheckCircle2 className="size-4 text-emerald-500 dark:text-emerald-400" />
            <span>{draftYear} Draft Complete</span>
          </div>
        ) : (
          <>
            <p className="font-medium text-muted-foreground">
              {draftYear} Draft Start:{" "}
              {userDraftDetails.draftStart
                ? userDraftDetails.draftStart.toDateString()
                : "TBD"}{" "}
              @ {userDraftDetails.draftTime || "TBD"}
            </p>
            <DraftCountdownTimer targetDate={draftDetails.serverDetails} />
          </>
        )}
      </div>

      {/* Mobile-Only On-The-Clock Banner */}
      {!isDraftCompleted && currentPick && (
        <div className="flex sm:hidden items-center justify-between px-3 py-2 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-xs shadow-md">
          <div className="flex items-center gap-1.5 truncate">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            <span className="text-emerald-700 dark:text-emerald-200 truncate">
              On Clock:{" "}
              <strong className="text-foreground font-semibold">
                {currentPick.team.name}
              </strong>{" "}
              (#{currentPick.draft_pick.pickNumber})
            </span>
          </div>
          <PickCountdownTimer targetDate={currentPick.draft_pick.clockEndsAt} />
        </div>
      )}

      {/* Picks Banner / Draft Order */}
      <div className="flex items-center bg-card/60 dark:bg-white/5 backdrop-blur-md rounded-lg border border-border/40 dark:border-white/10 px-2 py-1">
        <div className="flex flex-col border-r border-border/40 dark:border-white/15 justify-center text-xs md:text-sm pr-2 text-muted-foreground">
          <p className="p-1 rotate-270 uppercase tracking-widest font-semibold">
            Picks
          </p>
        </div>
        <div className="flex grow h-16 p-2 items-center overflow-hidden">
          <ScrollArea className="w-full whitespace-nowrap overflow-x-auto">
            <div>
              {isDraftCompleted ? (
                <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-sm font-medium pl-3 h-full">
                  <CheckCircle2 className="size-4 shrink-0 text-emerald-500 dark:text-emerald-400" />
                  <span>
                    The {draftYear} Draft is complete! All picks have been made.
                  </span>
                </div>
              ) : draftPicks && draftPicks.length > 0 ? (
                <DraftQueueList draftQueue={draftPicks} />
              ) : (
                <div className="flex items-center gap-2 text-muted-foreground text-sm pl-3 h-full">
                  <Clock className="size-4 shrink-0 text-amber-500 dark:text-amber-400" />
                  <span>
                    {draftOrder.length > 0
                      ? `The ${draftYear} Draft order is set. Picks have not been created yet.`
                      : `The ${draftYear} Draft has not started yet. Draft order has not been established.`}
                  </span>
                </div>
              )}
            </div>
            <ScrollBar orientation="horizontal" />
          </ScrollArea>
        </div>
        {isCommissioner && (
          <div className="p-0 place-content-center">
            <DraftOrderDialog
              draftOrderList={draftPicks}
              savedDraftOrder={draftOrder}
              leagueTeams={allTeams}
              draftId={draftId}
              draftStatus={activeDraft.status}
              snakeDraft={draftSettings.snakeDraft}
              isCompleted={isDraftCompleted}
            />
          </div>
        )}
      </div>

      <div className="flex flex-col grow gap-4">
        <DraftDataTable data={draftablePlayers} draftId={draftId} />
      </div>
      <div className="flex fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 max-w-[calc(100%-2rem)] sm:max-w-fit mx-auto inset-x-0 bg-card/90 dark:bg-slate-950/90 backdrop-blur-md border border-border/50 dark:border-white/20 rounded-full justify-center items-center shadow-2xl py-1 px-3 sm:px-4 gap-1 sm:gap-2 text-foreground">
        <div>
          <Suspense
            fallback={
              <span className="px-4 py-2 text-sm text-muted-foreground">
                Queue
              </span>
            }
          >
            <QueueDrawer draftId={draftId} />
          </Suspense>
        </div>
        <div>
          <WriteInDialog />
        </div>
        <div>
          <Suspense
            fallback={
              <span className="px-4 py-2 text-sm text-muted-foreground">
                History
              </span>
            }
          >
            <DraftHistoryDialog draftId={draftId} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
