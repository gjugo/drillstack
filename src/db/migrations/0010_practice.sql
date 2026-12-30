CREATE TABLE "practice" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"question_id" text NOT NULL,
	"source_hash" text NOT NULL,
	"phases" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"day" date NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "explanation" DROP CONSTRAINT "explanation_variant_check";--> statement-breakpoint
ALTER TABLE "practice" ADD CONSTRAINT "practice_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "practice" ADD CONSTRAINT "practice_question_id_question_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."question"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "practice_user" ON "practice" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "practice_open_once" ON "practice" USING btree ("user_id","question_id") WHERE finished_at is null;--> statement-breakpoint
ALTER TABLE "explanation" ADD CONSTRAINT "explanation_variant_check" CHECK ("explanation"."variant" in ('simple', 'walkthrough', 'steps', 'breakdown', 'guided'));