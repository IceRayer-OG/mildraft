import { sql } from "drizzle-orm";
import {
  index,
  integer,
  pgTableCreator,
  timestamp,
  time,
  varchar,
  boolean,
  pgEnum,
  unique,
  date,
  text,
  numeric,
} from "drizzle-orm/pg-core";

export const createTable = pgTableCreator((name) => `mildraft_${name}`);
export const positions = pgEnum("positions", [
  "RHP",
  "LHP",
  "C",
  "1B",
  "2B",
  "3B",
  "SS",
  "OF",
  "CI",
  "MI",
  "INF",
  "DH",
  "UTIL",
]);
export const throws = pgEnum("throws", ["R", "L", "B", "S"]);
export const bats = pgEnum("bats", ["R", "L", "B", "S"]);
export const statusEnum = pgEnum("pick_status", [
  "pending", // Future pick
  "on the clock", // Currently active window
  "overdue", // Skipped, but can still pick
  "completed", // Pick has been made
]);

export const posts = createTable(
  `post`,
  {
    id: integer("id").primaryKey().generatedByDefaultAsIdentity(),
    title: varchar("title", { length: 256 }),
    body: varchar("body", { length: 1024 }),
    textBody: text("text_body"),
    leagueId: integer("league_id").references(() => leagues.id),
    ownerId: varchar("owner_id", { length: 256 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).$onUpdate(
      () => new Date(),
    ),
  },
  (example) => [
    index("name_idx").on(example.title),
    index("post_league_created_idx").on(example.leagueId, example.createdAt),
  ],
);

export const leagues = createTable(
  `league`,
  {
    id: integer("id").primaryKey().generatedByDefaultAsIdentity(),
    name: varchar("name", { length: 256 }),
    abbreviation: varchar("abbreviation", { length: 4 }),
    commissioner: varchar("commissioner", { length: 256 }),
    coCommissioners: varchar("co_commissioners", { length: 256 })
      .array()
      .notNull()
      .default(sql`ARRAY[]::varchar[]`),
    timezone: varchar("time_zone", { length: 256 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).$onUpdate(
      () => new Date(),
    ),
  },
  (example) => [index("league_idx").on(example.name)],
);

export const teams = createTable(
  `team`,
  {
    id: integer("id").primaryKey().generatedByDefaultAsIdentity(),
    name: varchar("name", { length: 256 }).notNull(),
    leagueId: integer("league_id")
      .notNull()
      .references(() => leagues.id),
    ownerId: varchar("owner_id", { length: 256 }),
    abbreviation: varchar("abbreviation", { length: 5 }),
    autoDraftEnabled: boolean("auto_draft_enabled").default(false),
    autoDraftMode: varchar("auto_draft_mode", { length: 32 }).default("instant"),
    email: varchar("email", { length: 256 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).$onUpdate(
      () => new Date(),
    ),
  },
  (example) => [
    index("team_idx").on(example.name),
    index("team_league_idx").on(example.leagueId),
    index("team_owner_idx").on(example.ownerId),
    unique("team_league_owner_unique").on(example.leagueId, example.ownerId),
  ],
);

export const players = createTable(
  `player`,
  {
    id: integer("id").primaryKey().generatedByDefaultAsIdentity(),
    name: varchar("name", { length: 256 }),
    leagueId: integer("league_id")
      .notNull()
      .references(() => leagues.id),
    teamId: integer("team_id")
      .notNull()
      .references(() => teams.id),
    proId: integer("pro_id")
      .notNull()
      .references(() => pros.id),
    position: positions("positions"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).$onUpdate(
      () => new Date(),
    ),
  },
  (example) => [
    index("player_idx").on(example.name),
    index("player_team_idx").on(example.teamId),
    index("player_league_idx").on(example.leagueId),
    unique("playerProId").on(example.proId, example.leagueId),
  ],
);

export const drafts = createTable(
  `draft`,
  {
    id: integer("id").primaryKey().generatedByDefaultAsIdentity(),
    leagueId: integer("league_id").references(() => leagues.id),
    draftYear: integer("draft_year"),
    status: varchar("status", { length: 32 }).default("setup").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).$onUpdate(
      () => new Date(),
    ),
  },
  (example) => [
    index("draft_league_year_idx").on(example.leagueId, example.draftYear),
  ],
);

export const draftOrders = createTable(
  `draft_order`,
  {
    id: integer("id").primaryKey().generatedByDefaultAsIdentity(),
    leagueId: integer("league_id")
      .references(() => leagues.id)
      .notNull(),
    draftId: integer("draft_id")
      .references(() => drafts.id)
      .notNull(),
    teamId: integer("team_id")
      .references(() => teams.id)
      .notNull(),
    slotNumber: integer("slot_number").notNull(),
    pickCount: integer("pick_count"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).$onUpdate(
      () => new Date(),
    ),
  },
  (example) => [
    index("draft_order_draft_slot_idx").on(example.draftId, example.slotNumber),
    unique("draft_order_slot_unique").on(example.draftId, example.slotNumber),
    unique("draft_order_team_unique").on(example.draftId, example.teamId),
  ],
);

export const draftPicks = createTable(
  `draft_pick`,
  {
    id: integer("id").primaryKey().generatedByDefaultAsIdentity(),
    pickNumber: integer("pick_number").notNull(),
    round: integer("round"),
    leagueId: integer("league_id")
      .references(() => leagues.id)
      .notNull(),
    draftId: integer("draft_id")
      .references(() => drafts.id)
      .notNull(),
    playerId: integer("player_id").references(() => pros.id),
    teamId: integer("team_id")
      .references(() => teams.id)
      .notNull(),
    originalTeamId: integer("original_team_id").references(() => teams.id),
    isWriteIn: boolean("is_write_in").default(false),
    writeInName: varchar("write_in", { length: 256 }),
    pickMade: boolean("pick_made").default(false),
    isOnClock: boolean("is_on_clock").default(false),
    onClockAt: timestamp("on_clock_at", { withTimezone: true }),
    clockEndsAt: timestamp("clock_ends_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    isAutoSkipped: boolean("is_auto_skipped").default(false),
    status: statusEnum("pick_status").default("pending").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).$onUpdate(
      () => new Date(),
    ),
  },
  (example) => [
    index("draft_pick_draft_status_idx").on(example.draftId, example.status),
    index("draft_pick_team_idx").on(example.teamId),
    index("draft_pick_player_idx").on(example.playerId),
    unique("draftPickId").on(example.draftId, example.pickNumber),
    unique("draft_player_unique").on(example.draftId, example.playerId),
  ],
);

export const draftSettings = createTable(
  `draft_settings`,
  {
    id: integer("id").primaryKey().generatedByDefaultAsIdentity(),
    leagueId: integer("league_id")
      .notNull()
      .references(() => leagues.id),
    draftId: integer("draft_id")
      .notNull()
      .references(() => drafts.id),
    draftStartDate: date("darft_start_date", { mode: "date" }),
    draftStartTime: time("darft_start_time", { withTimezone: true }),
    startDate: timestamp("start_date", { withTimezone: true }).notNull(),
    draftType: varchar("draft_type", { length: 256 }),
    snakeDraft: boolean("snake_draft").default(false),
    pickDuration: integer("pick_duration"),
    overnightPauseEnable: boolean("overnight_pause_enable").default(false),
    pauseStartTime: time("pause_start_time", { withTimezone: true }),
    pauseEndTime: time("pause_end_time", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).$onUpdate(
      () => new Date(),
    ),
  },
  (example) => [
    index("draft_settings_league_draft_idx").on(
      example.leagueId,
      example.draftId,
    ),
  ],
);

export const pros = createTable(
  `pros`,
  {
    id: integer("id").primaryKey().generatedByDefaultAsIdentity(),
    mlbamId: integer("mlbam_id"),
    playerNumber: integer("player_number"),
    playerFirstName: varchar("player_first_name", { length: 256 }),
    playerLastName: varchar("player_last_name", { length: 256 }),
    playerName: varchar("player_name", { length: 256 }),
    team: varchar("team", { length: 256 }),
    org: varchar("org", { length: 256 }),
    orgId: integer("org_id"),
    affiliateTeam: varchar("affiliate_team", { length: 256 }),
    position: positions("position").array(),
    level: varchar("level", { length: 256 }),
    age: integer("age"),
    height: varchar("height", { length: 256 }),
    weight: integer("weight"),
    throws: throws("throws"),
    bats: bats("bats"),
    rank: integer("rank"),
    teamRank: integer("team_rank"),
    draftRank: integer("draft_rank"),
    intlRank: integer("intl_rank"),
    lists: varchar("lists", { length: 64 }).array(),
    eta: integer("eta"),
    headshotUrl: varchar("headshot_url", { length: 512 }),
    careerMlbAtBats: integer("career_mlb_at_bats").default(0).notNull(),
    careerMlbInningsPitched: numeric("career_mlb_innings_pitched", {
      precision: 5,
      scale: 1,
    })
      .default("0.0")
      .notNull(),
    mlbDebutDate: date("mlb_debut_date"),
    isMilEligible: boolean("is_mil_eligible").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).$onUpdate(
      () => new Date(),
    ),
  },
  (example) => [
    index("pros_eligibility_idx").on(example.isMilEligible),
    unique("pros_mlbam_id_unique").on(example.mlbamId),
  ],
);

export const settings = createTable(
  `settings`,
  {
    id: integer("id").primaryKey().generatedByDefaultAsIdentity(),
    leagueId: integer("league_id")
      .notNull()
      .references(() => leagues.id),
    draftsEnabled: boolean("drafts_enabled").default(false),
    name: varchar("name", { length: 256 }),
    abbreviation: varchar("abbreviation", { length: 5 }),
    primaryColor: varchar("primary_color", { length: 7 }),
    sceondaryColor: varchar("secondary_color", { length: 7 }),
    teams: integer("teams"),
    teamLogosEnabled: boolean("team_logos_enabled").default(true),
    timezone: varchar("time_zone", { length: 256 }),
    maxCareerAtBats: integer("max_career_at_bats").default(130).notNull(),
    maxCareerInningsPitched: numeric("max_career_innings_pitched", {
      precision: 5,
      scale: 1,
    })
      .default("50.0")
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).$onUpdate(
      () => new Date(),
    ),
  },
  (example) => [index("settings_league_idx").on(example.leagueId)],
);

export const queues = createTable(
  `queue`,
  {
    id: integer("id").primaryKey().generatedByDefaultAsIdentity(),
    leagueId: integer("league_id").references(() => leagues.id),
    draftId: integer("draft_id").references(() => drafts.id),
    teamId: integer("team_id").references(() => teams.id),
    playerId: integer("player_id").references(() => pros.id),
    userId: varchar("user_id", { length: 256 }),
    name: varchar("name", { length: 256 }),
    queueRank: integer("queue_rank"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).$onUpdate(
      () => new Date(),
    ),
  },
  (example) => [
    index("queue_idx").on(example.playerId),
    index("queue_user_draft_rank_idx").on(
      example.userId,
      example.draftId,
      example.queueRank,
    ),
    unique("inQueue").on(example.userId, example.draftId, example.playerId),
  ],
);
