DROP INDEX "draft_pick_idx";--> statement-breakpoint
DROP INDEX "draft_settings_idx";--> statement-breakpoint
DROP INDEX "settings_idx";--> statement-breakpoint
DROP INDEX "pros_idx";--> statement-breakpoint
DROP INDEX "pros_mlbam_idx";--> statement-breakpoint
ALTER TABLE "mildraft_draft_pick" ALTER COLUMN "on_clock_at" SET DATA TYPE timestamp with time zone USING "on_clock_at"::timestamp with time zone;--> statement-breakpoint
ALTER TABLE "mildraft_draft_pick" ALTER COLUMN "on_clock_at" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "mildraft_draft_pick" ALTER COLUMN "clock_ends_at" SET DATA TYPE timestamp with time zone USING "clock_ends_at"::timestamp with time zone;--> statement-breakpoint
ALTER TABLE "mildraft_draft_pick" ALTER COLUMN "completed_at" SET DATA TYPE timestamp with time zone USING "completed_at"::timestamp with time zone;--> statement-breakpoint
ALTER TABLE "mildraft_draft_pick" ADD CONSTRAINT "draft_player_unique" UNIQUE("draft_id","player_id");--> statement-breakpoint
ALTER TABLE "mildraft_team" ADD CONSTRAINT "team_league_owner_unique" UNIQUE("league_id","owner_id");--> statement-breakpoint
ALTER TABLE "mildraft_queue" DROP CONSTRAINT "inQueue";--> statement-breakpoint
ALTER TABLE "mildraft_queue" ADD CONSTRAINT "inQueue" UNIQUE("user_id","draft_id","player_id");--> statement-breakpoint
CREATE INDEX "draft_pick_draft_status_idx" ON "mildraft_draft_pick" ("draft_id","pick_status");--> statement-breakpoint
CREATE INDEX "draft_pick_team_idx" ON "mildraft_draft_pick" ("team_id");--> statement-breakpoint
CREATE INDEX "draft_pick_player_idx" ON "mildraft_draft_pick" ("player_id");--> statement-breakpoint
CREATE INDEX "draft_settings_league_draft_idx" ON "mildraft_draft_settings" ("league_id","draft_id");--> statement-breakpoint
CREATE INDEX "draft_league_year_idx" ON "mildraft_draft" ("league_id","draft_year");--> statement-breakpoint
CREATE INDEX "player_team_idx" ON "mildraft_player" ("team_id");--> statement-breakpoint
CREATE INDEX "player_league_idx" ON "mildraft_player" ("league_id");--> statement-breakpoint
CREATE INDEX "post_league_created_idx" ON "mildraft_post" ("league_id","created_at");--> statement-breakpoint
CREATE INDEX "queue_user_draft_rank_idx" ON "mildraft_queue" ("user_id","draft_id","queue_rank");--> statement-breakpoint
CREATE INDEX "settings_league_idx" ON "mildraft_settings" ("league_id");--> statement-breakpoint
CREATE INDEX "team_league_idx" ON "mildraft_team" ("league_id");--> statement-breakpoint
CREATE INDEX "team_owner_idx" ON "mildraft_team" ("owner_id");