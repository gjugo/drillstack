ALTER TABLE "user" ADD COLUMN "is_anonymous" boolean DEFAULT false;--> statement-breakpoint
CREATE INDEX "answer_user" ON "answer" USING btree ("user_id");