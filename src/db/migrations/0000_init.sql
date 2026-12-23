CREATE TABLE "account" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp,
	"refresh_token_expires_at" timestamp,
	"scope" text,
	"password" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"role" text DEFAULT 'user' NOT NULL,
	CONSTRAINT "user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "content_import" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "content_import_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"tool" text NOT NULL,
	"content_id" text NOT NULL,
	"result" text NOT NULL,
	"detail" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "content_import_result_check" CHECK ("content_import"."result" in ('created', 'updated', 'unchanged', 'rejected'))
);
--> statement-breakpoint
CREATE TABLE "lesson" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"track" text NOT NULL,
	"category" text,
	"position" integer NOT NULL,
	"title" text NOT NULL,
	"focus" text DEFAULT '' NOT NULL,
	"level" text NOT NULL,
	"minutes" integer,
	"body" jsonb,
	"status" text DEFAULT 'planned' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lesson_kind_track_position" UNIQUE("kind","track","position"),
	CONSTRAINT "lesson_kind_check" CHECK ("lesson"."kind" in ('code', 'design')),
	CONSTRAINT "lesson_status_check" CHECK ("lesson"."status" in ('planned', 'draft', 'live', 'retired')),
	CONSTRAINT "lesson_body_check" CHECK ("lesson"."status" = 'planned' or "lesson"."body" is not null)
);
--> statement-breakpoint
CREATE TABLE "question" (
	"id" text PRIMARY KEY NOT NULL,
	"topic_id" text NOT NULL,
	"track_id" text NOT NULL,
	"tutorial_id" text,
	"tag" text NOT NULL,
	"type" text DEFAULT 'choice' NOT NULL,
	"level" integer NOT NULL,
	"prompt" text NOT NULL,
	"prompt_hash" text NOT NULL,
	"body" jsonb NOT NULL,
	"status" text DEFAULT 'live' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "question_prompt_hash_unique" UNIQUE("prompt_hash"),
	CONSTRAINT "question_type_check" CHECK ("question"."type" in ('choice', 'open')),
	CONSTRAINT "question_level_check" CHECK ("question"."level" between 1 and 3),
	CONSTRAINT "question_status_check" CHECK ("question"."status" in ('draft', 'live', 'retired'))
);
--> statement-breakpoint
CREATE TABLE "topic" (
	"id" text PRIMARY KEY NOT NULL,
	"track_id" text NOT NULL,
	"position" integer NOT NULL,
	"title" text NOT NULL,
	"focus" text DEFAULT '' NOT NULL,
	"level" text NOT NULL,
	"quiz_tags" text[] DEFAULT '{}' NOT NULL,
	CONSTRAINT "topic_track_position" UNIQUE("track_id","position"),
	CONSTRAINT "topic_level_check" CHECK ("topic"."level" in ('intro', 'basic', 'medium', 'advanced'))
);
--> statement-breakpoint
CREATE TABLE "track" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"position" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tutorial" (
	"id" text PRIMARY KEY NOT NULL,
	"topic_id" text NOT NULL,
	"part" integer DEFAULT 1 NOT NULL,
	"title" text NOT NULL,
	"minutes" integer NOT NULL,
	"body" jsonb NOT NULL,
	"status" text DEFAULT 'live' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tutorial_topic_part" UNIQUE("topic_id","part"),
	CONSTRAINT "tutorial_part_check" CHECK ("tutorial"."part" between 1 and 4),
	CONSTRAINT "tutorial_status_check" CHECK ("tutorial"."status" in ('draft', 'live', 'retired'))
);
--> statement-breakpoint
CREATE TABLE "answer" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "answer_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"user_id" text NOT NULL,
	"session_id" uuid,
	"question_id" text NOT NULL,
	"is_correct" boolean NOT NULL,
	"points" integer NOT NULL,
	"ranked" boolean NOT NULL,
	"answered_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "answer_session_question" UNIQUE("session_id","question_id"),
	CONSTRAINT "answer_points_check" CHECK ("answer"."points" >= 0)
);
--> statement-breakpoint
CREATE TABLE "content_done" (
	"user_id" text NOT NULL,
	"kind" text NOT NULL,
	"content_id" text NOT NULL,
	"done_on" date NOT NULL,
	CONSTRAINT "content_done_user_id_kind_content_id_pk" PRIMARY KEY("user_id","kind","content_id"),
	CONSTRAINT "content_done_kind_check" CHECK ("content_done"."kind" in ('tutorial', 'code', 'design'))
);
--> statement-breakpoint
CREATE TABLE "daily_progress" (
	"user_id" text NOT NULL,
	"day" date NOT NULL,
	"answered" integer DEFAULT 0 NOT NULL,
	"correct" integer DEFAULT 0 NOT NULL,
	"points" integer DEFAULT 0 NOT NULL,
	"review_done" boolean DEFAULT false NOT NULL,
	"mix_done" boolean DEFAULT false NOT NULL,
	CONSTRAINT "daily_progress_user_id_day_pk" PRIMARY KEY("user_id","day")
);
--> statement-breakpoint
CREATE TABLE "quiz_session" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"kind" text NOT NULL,
	"day" date NOT NULL,
	"mode" text NOT NULL,
	"required" integer NOT NULL,
	"completed_at" timestamp with time zone,
	CONSTRAINT "quiz_session_user_kind_day" UNIQUE("user_id","kind","day"),
	CONSTRAINT "quiz_session_kind_check" CHECK ("quiz_session"."kind" in ('daily', 'mix')),
	CONSTRAINT "quiz_session_mode_check" CHECK ("quiz_session"."mode" in ('quiz', 'flash'))
);
--> statement-breakpoint
CREATE TABLE "review_card" (
	"user_id" text NOT NULL,
	"question_id" text NOT NULL,
	"box" integer NOT NULL,
	"due_on" date,
	"right_count" integer DEFAULT 0 NOT NULL,
	"wrong_count" integer DEFAULT 0 NOT NULL,
	"last_on" date NOT NULL,
	CONSTRAINT "review_card_user_id_question_id_pk" PRIMARY KEY("user_id","question_id")
);
--> statement-breakpoint
CREATE TABLE "session_item" (
	"session_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"question_id" text NOT NULL,
	"options" text[],
	CONSTRAINT "session_item_session_id_position_pk" PRIMARY KEY("session_id","position"),
	CONSTRAINT "session_item_question" UNIQUE("session_id","question_id")
);
--> statement-breakpoint
CREATE TABLE "topic_choice" (
	"user_id" text NOT NULL,
	"topic_id" text NOT NULL,
	"state" text NOT NULL,
	CONSTRAINT "topic_choice_user_id_topic_id_pk" PRIMARY KEY("user_id","topic_id"),
	CONSTRAINT "topic_choice_state_check" CHECK ("topic_choice"."state" in ('off', 'priority'))
);
--> statement-breakpoint
CREATE TABLE "track_choice" (
	"user_id" text NOT NULL,
	"area" text NOT NULL,
	"track" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "track_choice_user_id_area_track_pk" PRIMARY KEY("user_id","area","track"),
	CONSTRAINT "track_choice_area_check" CHECK ("track_choice"."area" in ('quiz', 'tutorial', 'code', 'design'))
);
--> statement-breakpoint
CREATE TABLE "user_settings" (
	"user_id" text PRIMARY KEY NOT NULL,
	"level" text DEFAULT 'senior' NOT NULL,
	"mode" text DEFAULT 'quiz' NOT NULL,
	"timezone" text DEFAULT 'Europe/Zagreb' NOT NULL,
	"quiet" boolean DEFAULT false NOT NULL,
	"nickname" text,
	"on_leaderboard" boolean DEFAULT false NOT NULL,
	CONSTRAINT "user_settings_nickname_unique" UNIQUE("nickname"),
	CONSTRAINT "user_settings_level_check" CHECK ("user_settings"."level" in ('junior', 'mid', 'senior')),
	CONSTRAINT "user_settings_mode_check" CHECK ("user_settings"."mode" in ('quiz', 'flash')),
	CONSTRAINT "user_settings_nickname_check" CHECK (not "user_settings"."on_leaderboard" or "user_settings"."nickname" is not null)
);
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "question" ADD CONSTRAINT "question_topic_id_topic_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."topic"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "question" ADD CONSTRAINT "question_track_id_track_id_fk" FOREIGN KEY ("track_id") REFERENCES "public"."track"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "question" ADD CONSTRAINT "question_tutorial_id_tutorial_id_fk" FOREIGN KEY ("tutorial_id") REFERENCES "public"."tutorial"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "topic" ADD CONSTRAINT "topic_track_id_track_id_fk" FOREIGN KEY ("track_id") REFERENCES "public"."track"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tutorial" ADD CONSTRAINT "tutorial_topic_id_topic_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."topic"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "answer" ADD CONSTRAINT "answer_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "answer" ADD CONSTRAINT "answer_session_id_quiz_session_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."quiz_session"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "answer" ADD CONSTRAINT "answer_question_id_question_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."question"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_done" ADD CONSTRAINT "content_done_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_progress" ADD CONSTRAINT "daily_progress_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quiz_session" ADD CONSTRAINT "quiz_session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_card" ADD CONSTRAINT "review_card_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_card" ADD CONSTRAINT "review_card_question_id_question_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."question"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_item" ADD CONSTRAINT "session_item_session_id_quiz_session_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."quiz_session"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_item" ADD CONSTRAINT "session_item_question_id_question_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."question"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "topic_choice" ADD CONSTRAINT "topic_choice_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "topic_choice" ADD CONSTRAINT "topic_choice_topic_id_topic_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."topic"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "track_choice" ADD CONSTRAINT "track_choice_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "account_userId_idx" ON "account" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "session_userId_idx" ON "session" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "verification_identifier_idx" ON "verification" USING btree ("identifier");--> statement-breakpoint
CREATE INDEX "question_topic_idx" ON "question" USING btree ("topic_id") WHERE status = 'live';--> statement-breakpoint
CREATE INDEX "question_track_idx" ON "question" USING btree ("track_id","level") WHERE status = 'live';--> statement-breakpoint
CREATE UNIQUE INDEX "answer_ranked_once" ON "answer" USING btree ("user_id","question_id") WHERE ranked;--> statement-breakpoint
-- INCLUDE is written by hand: Drizzle cannot express it.
CREATE INDEX "answer_ranked_time" ON "answer" USING btree ("answered_at") INCLUDE ("user_id","points") WHERE ranked;--> statement-breakpoint
CREATE INDEX "review_card_due" ON "review_card" USING btree ("user_id","due_on");--> statement-breakpoint
-- By hand: the user table is generated by Better Auth, which writes no checks.
ALTER TABLE "user" ADD CONSTRAINT "user_role_check" CHECK ("user"."role" in ('user', 'admin'));
