import z from "zod";

export const positions = z.enum(["RHP", "LHP", "C", "1B", "2B", "3B", "SS", "OF", "CI", "MI", "INF", "DH", "UTIL"]);
export const status = z.enum(['pending', 'on the clock', 'overdue', 'completed']);

export const queueDraftPickSchema = z.object({
  team: z.object({
    id: z.number(),
    name: z.string(),
    abbreviation: z.string(),
    autoDraftEnabled: z.boolean().nullable().optional(),
  }),
  draft_pick: z.object({
    id: z.number(),
    pickNumber: z.number(),
    leagueId: z.number(),
    draftId: z.number(),
    status: status,
    clockEndsAt: z.date(),
  }),
});

export const compeltedDraftPickSchema = z.object({
  pickNumber: z.number(),
  playerName: z.string(),
  position: positions.array(),
  teamName: z.string(),
});

export const draftablePlayersSchema = z.object({
  id: z.number(),
  rank: z.number(),
  draftRank: z.number(),
  teamRank: z.number(),
  playerName: z.string(),
  position: positions.array(),
  team: z.string(),
  age: z.number(),
  height: z.string(),
  weight: z.number(),
  throws: z.enum(["R", "L", "B", "S"]),
  bats: z.enum(["R", "L", "B", "S"]),
});

export const queuePlayersSchema = z.object({
  id: z.number(),
  rank: z.number(),
  draftRank: z.number(),
  teamRank: z.number(),
  playerName: z.string(),
  position: positions.array(),
  team: z.string(),
  age: z.number(),
  height: z.string(),
  weight: z.number(),
  throws: z.enum(["R", "L", "B", "S"]),
  bats: z.enum(["R", "L", "B", "S"]),
});

export const reorderQueueItemSchema = z.object({
  playerId: z.number().int().positive(),
  rank: z.number().int().min(0),
});

export const reorderQueueSchema = z.array(reorderQueueItemSchema).max(500);

export const playerActionInputSchema = z.object({
  id: z.number().int().positive(),
  playerName: z.string().trim().min(1).max(256),
});

export const writeInPlayerInputSchema = z
  .string()
  .trim()
  .min(2, "Player name must be at least 2 characters")
  .max(120, "Player name must be 120 characters or fewer");

export const positiveIntSchema = z.number().int().positive();
export const optionalPositiveIntSchema = z.number().int().positive().optional();

export const autoDraftSettingsInputSchema = z.object({
  enabled: z.boolean(),
  mode: z.enum(["instant", "safety_net"]).optional(),
});

export const inngestPickSchema = z.object({
  pickId: z.number(),
  startsAt: z.date(),
  endsAt: z.date(),
});

export const calculateTimeLeft = (targetDate: Date) => {
  const difference = +targetDate - +new Date();
  const timeLeft = {
    state: {
    active: false,
    },
    dateData: {
    D: 0,
    H: 0,
    M: 0,
    S: 0,
    }
  };

  if (difference > 0) {
    timeLeft.state.active = true;
    timeLeft.dateData.D = Math.floor(difference / (1000 * 60 * 60 * 24));
    timeLeft.dateData.H = Math.floor((difference / (1000 * 60 * 60)) % 24);
    timeLeft.dateData.M = Math.floor((difference / 1000 / 60) % 60);
    timeLeft.dateData.S = Math.floor((difference / 1000) % 60);
  }

  return timeLeft;
};

export const draftResultsSchema = z.object({
  pickNumber: z.number(),
  teamName: z.string(),
  playerName: z.string(),
});

export type QueueDraftPick = z.infer<typeof queueDraftPickSchema>;
export type DraftablePlayers = z.infer<typeof draftablePlayersSchema>;
export type QueuePlayers = z.infer<typeof queuePlayersSchema>;
export type CompletedDraftPicks = z.infer<typeof compeltedDraftPickSchema>;
export type InngestPick = z.infer<typeof inngestPickSchema>;
export type DraftResults = z.infer<typeof draftResultsSchema>;
export type reorderQueue = z.infer<typeof reorderQueueSchema>;
