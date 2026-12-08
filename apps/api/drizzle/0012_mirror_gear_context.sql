ALTER TABLE "mirror_world_results" ADD COLUMN "gear_context" jsonb;
--> statement-breakpoint
ALTER TABLE "mirror_world_sessions" ALTER COLUMN "duration_seconds" SET DEFAULT 600;
