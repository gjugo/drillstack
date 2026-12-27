CREATE TABLE "explanation" (
	"id" text PRIMARY KEY NOT NULL,
	"content_type" text NOT NULL,
	"content_id" text NOT NULL,
	"variant" text NOT NULL,
	"source_hash" text NOT NULL,
	"body" jsonb NOT NULL,
	"status" text DEFAULT 'live' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "explanation_content_type_check" CHECK ("explanation"."content_type" in ('question', 'tutorial', 'code', 'design')),
	CONSTRAINT "explanation_variant_check" CHECK ("explanation"."variant" in ('simple', 'walkthrough', 'steps')),
	CONSTRAINT "explanation_status_check" CHECK ("explanation"."status" in ('draft', 'live', 'retired'))
);
