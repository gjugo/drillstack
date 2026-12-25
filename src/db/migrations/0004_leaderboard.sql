ALTER TABLE "user_settings" DROP CONSTRAINT "user_settings_nickname_unique";--> statement-breakpoint
ALTER TABLE "session_item" ADD COLUMN "shown_at" timestamp with time zone;--> statement-breakpoint
CREATE UNIQUE INDEX "user_settings_nickname_once" ON "user_settings" USING btree (lower("nickname"));