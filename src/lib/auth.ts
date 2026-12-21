import "server-only";
import { cache } from "react";
import { auth } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";

import { db } from "~/server/db";
import { leagues } from "~/server/db/schema";

const getLeagueCommissioners = cache(async (leagueId: number) => {
  const [league] = await db
    .select({
      commissioner: leagues.commissioner,
      coCommissioners: leagues.coCommissioners,
    })
    .from(leagues)
    .where(eq(leagues.id, leagueId))
    .limit(1);

  return league ?? null;
});

/**
 * Enforces that a user is signed in via Clerk and returns their Clerk userId.
 */
export async function requireAuth(): Promise<string> {
  const { userId } = await auth();
  if (!userId) {
    throw new Error("Unauthorized: You must be logged in.");
  }
  return userId;
}

/**
 * Returns true if the currently authenticated user matches `commissioner` or `co_commissioners`
 * on the target `mildraft_league` row in Postgres.
 */
export async function isCommissionerUser(leagueId = 1): Promise<boolean> {
  const { userId } = await auth();
  if (!userId) return false;

  const league = await getLeagueCommissioners(leagueId);
  if (!league) return false;

  return (
    league.commissioner === userId ||
    league.coCommissioners.includes(userId)
  );
}

/**
 * Enforces commissioner privileges against Postgres `mildraft_league`.
 * Throws an Error if unauthenticated or not a commissioner/co-commissioner.
 */
export async function checkCommissionerAuthorization(
  leagueId = 1,
): Promise<{ userId: string }> {
  const userId = await requireAuth();
  const league = await getLeagueCommissioners(leagueId);

  if (
    !league ||
    (league.commissioner !== userId &&
      !league.coCommissioners.includes(userId))
  ) {
    throw new Error("Forbidden: Commissioner privileges required.");
  }

  return { userId };
}
