import z from "zod";

export const positions = z.enum(["RHP", "LHP", "C", "1B", "2B", "3B", "SS", "OF", "CI", "MI", "INF", "DH","UTIL"]);

export const teamSchema = z.object({
  id: z.number(),
  name: z.string(),
  abbreviation: z.string(),
});

export const unclaimedTeamSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().trim().min(1).max(256),
});

export const teamSettingsSchema = z.object({
  teamName: z.string().trim().min(1, "Team name is required").max(256),
  teamAbbreviation: z
    .string()
    .trim()
    .min(1, "Team abbreviation is required")
    .max(5, "Abbreviation must be 5 characters or fewer"),
  teamLogo: z.url("Invalid URL format").optional(),
  autoDraftEnabled: z.boolean(),
  autoDraftMode: z.enum(["instant", "safety_net"]).default("instant"),
});

export const playersSchema =  z.object({
  id: z.number(),
  proId: z.number(),
  teamId: z.number(),
  position: positions,
}); 

export const proSchema = z.object({
  id: z.number(),
  playerNumber: z.number(),
  playerFirstName: z.string(),
  playerLastName: z.string(),
  playerName: z.string(),
  team: z.string(),
  position: positions.array(),
  age: z.number(),
  height: z.string(),
  weight: z.number(),
  throws: z.enum(["R", "L", "B", "S"]),
  bats: z.enum(["R", "L", "B", "S"]),
  rank: z.number(),
});

export const teamPlayersSchema = z.object({
    player: playersSchema,
    pros: proSchema,
});

export const appErrorSchema = z.object({
  message: z.string(),
  status: z.enum(["error", "success"]),
});

export type Team = z.infer<typeof teamSchema>;
export type UnclaimedTeam = z.infer<typeof unclaimedTeamSchema>;
export type TeamSettings = z.infer<typeof teamSettingsSchema>;
export type TeamPlayers = z.infer<typeof teamPlayersSchema>;
export type AppError = z.infer<typeof appErrorSchema>;