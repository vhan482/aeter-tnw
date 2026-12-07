CREATE TABLE "league_workbook_imports" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "match_id" uuid NOT NULL,
  "original_name" varchar(160) NOT NULL,
  "sha256" varchar(64) NOT NULL,
  "bytes" integer NOT NULL,
  "workbook" bytea NOT NULL,
  "rows" jsonb NOT NULL,
  "row_count" integer NOT NULL,
  "uploaded_by" uuid,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "league_workbook_imports" ADD CONSTRAINT "league_workbook_imports_match_id_league_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."league_matches"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "league_workbook_imports" ADD CONSTRAINT "league_workbook_imports_uploaded_by_officer_accounts_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."officer_accounts"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "league_workbook_match_uidx" ON "league_workbook_imports" USING btree ("match_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "league_workbook_sha_uidx" ON "league_workbook_imports" USING btree ("sha256");
