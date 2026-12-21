import "server-only";
import { db } from "~/server/db";
import { teams, players, pros } from "~/server/db/schema";
import { eq, and, isNull, asc } from "drizzle-orm";
import { type TeamSettings } from "../utils/team";

export async function updateTeamSettings(
  teamData: TeamSettings,
  teamId: string,
): Promise<boolean> {
  await db
    .update(teams)
    .set({
      name: teamData.teamName,
      abbreviation: teamData.teamAbbreviation,
      autoDraftEnabled: teamData.autoDraftEnabled,
      autoDraftMode: teamData.autoDraftMode,
    })
    .where(eq(teams.ownerId, teamId));

  return true;
}

export async function getTeamSettings(teamOwnerId: string) {
  const [team] = await db.select().from(teams)
    .where(eq(teams.ownerId, teamOwnerId))
    .limit(1);

  if (!team) {
    return null; // No team found for the given ID
  }

  return team;
}

export async function getTeamIdByUserId(userId: string) {
    const [teamId] = await db.select({id: teams.id}).from(teams)
        .where(eq(teams.ownerId, userId))
        .limit(1);

    if(!teamId) {
      throw new Error("No team found for user");
    }
    
    return teamId;
}

export async function getTeamSettingsById(teamId: number) {
  const [team] = await db.select().from(teams)
    .where(eq(teams.id, teamId))
    .limit(1);

  if (!team) {
    return null; // No team found for the given ID
  }

  return team;
}

export async function getMyTeam(userId: string) {

  const [myTeamId] = await db.select({id: teams.id}).from(teams)
    .where(eq(teams.ownerId, userId))
    .limit(1);

  if(myTeamId === undefined) throw new Error("No team found");

  return getTeamRosterById(myTeamId.id);
}

export async function getTeamRosterById(teamId: number) {
  return db
    .select()
    .from(players)
    .leftJoin(pros, eq(players.proId, pros.id))
    .where(eq(players.teamId, teamId));
}

export async function getAllTeamsInLeague() {
  const leagueTeams = await db.select().from(teams)
    .where(eq(teams.leagueId, 1))
    .orderBy(asc(teams.name));

  return leagueTeams;
}

export async function dropPlayerFromMyTeam(playerId: number, userId: string) {
  // Check user is team owner
  const [myTeamId] = await db.select({id: teams.id}).from(teams)
    .where(eq(teams.ownerId, userId))
    .limit(1);

  if(myTeamId === undefined) throw new Error("No team found");

  // Delete player from team
  await db.delete(players).where(
    and(
      eq(players.id, playerId),
      eq(players.teamId, myTeamId.id)
    )
  );
}

export async function getLeagueUnclaimedTeams() {

  const unclaimedLeagueTeams = await db.select({id: teams.id, name: teams.name}).from(teams)
  .where(and(
    eq(teams.leagueId, 1),
    isNull(teams.ownerId)
  ))
  .orderBy(asc(teams.name));

  if(!unclaimedLeagueTeams) throw new Error("No teams found");

  return unclaimedLeagueTeams;

}

export async function postClaimTeam(
  teamId: number,
  userId: string,
): Promise<{ ok: true; name: string } | { ok: false; reason: string }> {
  const [targetTeam] = await db
    .select({
      id: teams.id,
      name: teams.name,
      leagueId: teams.leagueId,
      ownerId: teams.ownerId,
    })
    .from(teams)
    .where(eq(teams.id, teamId))
    .limit(1);

  if (!targetTeam) {
    return { ok: false, reason: "Team not found." };
  }

  if (targetTeam.ownerId !== null) {
    return { ok: false, reason: "This team has already been claimed." };
  }

  const [existingOwnedTeam] = await db
    .select({ id: teams.id })
    .from(teams)
    .where(
      and(eq(teams.leagueId, targetTeam.leagueId), eq(teams.ownerId, userId)),
    )
    .limit(1);

  if (existingOwnedTeam) {
    return {
      ok: false,
      reason: "You have already claimed a team in this league.",
    };
  }

  const updated = await db
    .update(teams)
    .set({ ownerId: userId })
    .where(and(eq(teams.id, teamId), isNull(teams.ownerId)))
    .returning({ id: teams.id, name: teams.name });

  if (!updated[0]) {
    return { ok: false, reason: "This team has already been claimed." };
  }

  return { ok: true, name: updated[0].name };
}
