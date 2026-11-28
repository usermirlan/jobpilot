CREATE TABLE "interview_questions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	"kind" varchar(20) NOT NULL,
	"topic" varchar(80) DEFAULT '' NOT NULL,
	"question" text NOT NULL,
	"hint" text DEFAULT '' NOT NULL,
	"answer" text,
	"feedback" jsonb,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"answered_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "applications" ADD COLUMN "reminded_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "telegram_chat_id" varchar(40);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "telegram_link_code" varchar(40);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "remind_daily" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "digest_sent_on" varchar(10);--> statement-breakpoint
ALTER TABLE "interview_questions" ADD CONSTRAINT "interview_questions_application_id_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."applications"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "questions_app_idx" ON "interview_questions" USING btree ("application_id","position");