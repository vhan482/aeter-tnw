ALTER TABLE "mirror_world_sessions" ADD COLUMN "archived_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "mirror_world_sessions" ADD COLUMN "archived_by" uuid;
--> statement-breakpoint
ALTER TABLE "mirror_world_sessions" ADD COLUMN "archive_reason" text;
--> statement-breakpoint
ALTER TABLE "mirror_world_sessions" ADD CONSTRAINT "mirror_world_sessions_archived_by_officer_accounts_id_fk" FOREIGN KEY ("archived_by") REFERENCES "public"."officer_accounts"("id") ON DELETE set null ON UPDATE no action;
