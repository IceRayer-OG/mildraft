import z from "zod";

function isValidTimeZone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

const timeStringSchema = z
  .string()
  .trim()
  .regex(
    /^\d{2}:\d{2}(:\d{2})?([+-]\d{2}(:?\d{2})?)?$/,
    "Invalid time format (expected HH:MM or HH:MM:SS)",
  );

export const leagueSettingsSchema = z.object({
  name: z.string().trim().min(1, "League name is required").max(256),
  abbreviation: z
    .string()
    .trim()
    .min(1, "Abbreviation is required")
    .max(5, "Abbreviation must be 5 characters or fewer"),
  timezone: z
    .string()
    .trim()
    .min(1)
    .max(256)
    .refine(isValidTimeZone, "Invalid IANA timezone (e.g., America/Los_Angeles)"),
});

export const draftPageDetails = z.object({
  draftStart: z.date(),
});

export const draftSettingsSchema = z.object({
  draftEnabled: z.boolean(),
  snakeDraft: z.boolean(),
  draftStart: z
    .date()
    .refine((d) => !Number.isNaN(d.getTime()), "Invalid draft start date"),
  draftTime: timeStringSchema,
  pickDuration: z
    .number()
    .int()
    .min(1, "Pick duration must be at least 1 hour")
    .max(720, "Pick duration cannot exceed 720 hours"),
  draftPauseEnabled: z.boolean(),
  draftPauseStartTime: timeStringSchema,
  draftPauseEndTime: timeStringSchema,
});

export const teamSettingsSchema = z.object({
  logoEnabled: z.boolean(),
  teamsAllowed: z
    .number()
    .int()
    .min(2, "At least 2 teams required")
    .max(64, "Cannot exceed 64 teams"),
});

export const leagueDataSchema = z.object({
  leagueId: z.number().int().positive(),
  draftId: z.number().int().positive(),
});

export const coCommissionersSchema = z.object({
  coCommissioners: z.array(z.string().trim().min(1).max(256)),
});

export interface CoCommissionerCandidate {
  teamId: number;
  teamName: string;
  ownerId: string;
}

export interface LeagueCoCommissionerData {
  commissioner: string | null;
  coCommissioners: string[];
  candidates: CoCommissionerCandidate[];
}

export type LeagueSettings = z.infer<typeof leagueSettingsSchema>;
export type DraftSettings = z.infer<typeof draftSettingsSchema>;
export type TeamSettings = z.infer<typeof teamSettingsSchema>;
export type LeagueData = z.infer<typeof leagueDataSchema>;
export type DraftPageDetails = z.infer<typeof draftPageDetails>;
export type CoCommissionersSettings = z.infer<typeof coCommissionersSchema>;
