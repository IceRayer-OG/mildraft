import { auth } from "@clerk/nextjs/server";

import { PlayerDataTable } from "~/app/_features/players/components/player-data-table";
import { getFreeAgentsAction } from "~/app/_features/players/actions/playerActions";
import { isCommissionerUser } from "~/lib/auth";

export const dynamic = "force-dynamic";

export default async function PlayerPage() {
  await auth.protect();

  const [data, isCommissioner] = await Promise.all([
    getFreeAgentsAction(),
    isCommissionerUser(),
  ]);

  return (
    <div className="flex flex-col min-h-screen w-full items-center p-3 sm:p-4 pb-12 text-foreground">
      <div className="grow w-full max-w-7xl">
        <PlayerDataTable data={data} isCommissioner={isCommissioner} />
      </div>
    </div>
  );
}
