CREATE TABLE "member_snapshot_reviews" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "current_id" uuid NOT NULL,
  "baseline_id" uuid NOT NULL,
  "version" integer NOT NULL,
  "resolutions" jsonb NOT NULL,
  "reviewed_by" uuid,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "member_snapshot_reviews" ADD CONSTRAINT "member_snapshot_reviews_current_id_member_workbook_imports_id_fk" FOREIGN KEY ("current_id") REFERENCES "public"."member_workbook_imports"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "member_snapshot_reviews" ADD CONSTRAINT "member_snapshot_reviews_baseline_id_member_workbook_imports_id_fk" FOREIGN KEY ("baseline_id") REFERENCES "public"."member_workbook_imports"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "member_snapshot_reviews" ADD CONSTRAINT "member_snapshot_reviews_reviewed_by_officer_accounts_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."officer_accounts"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "member_snapshot_review_version_uidx" ON "member_snapshot_reviews" USING btree ("current_id","baseline_id","version");
