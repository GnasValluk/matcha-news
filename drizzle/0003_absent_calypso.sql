CREATE TYPE "public"."application_status" AS ENUM('pending', 'approved', 'rejected', 'withdrawn');--> statement-breakpoint
CREATE TABLE "contributor_applications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"message" text NOT NULL,
	"sample_urls" text[] DEFAULT '{}'::text[] NOT NULL,
	"status" "application_status" DEFAULT 'pending' NOT NULL,
	"reviewed_by" uuid,
	"review_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"reviewed_at" timestamp with time zone,
	CONSTRAINT "contributor_applications_message_not_blank_check" CHECK (length(btrim("contributor_applications"."message")) > 0),
	CONSTRAINT "contributor_applications_review_state_check" CHECK (("contributor_applications"."status" = 'pending' AND "contributor_applications"."reviewed_at" IS NULL) OR ("contributor_applications"."status" <> 'pending' AND "contributor_applications"."reviewed_at" IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "contributor_applications" ADD CONSTRAINT "contributor_applications_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contributor_applications" ADD CONSTRAINT "contributor_applications_reviewed_by_profiles_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "contributor_applications_one_pending_per_user_idx" ON "contributor_applications" USING btree ("user_id") WHERE "contributor_applications"."status" = 'pending';--> statement-breakpoint
CREATE INDEX "contributor_applications_status_created_at_idx" ON "contributor_applications" USING btree ("status","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "contributor_applications_user_created_at_idx" ON "contributor_applications" USING btree ("user_id","created_at" DESC NULLS LAST);