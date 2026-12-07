CREATE TABLE "member_workbook_imports" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "original_name" varchar(160) NOT NULL,
  "sha256" varchar(64) NOT NULL,
  "bytes" integer NOT NULL,
  "workbook" bytea NOT NULL,
  "rows" jsonb NOT NULL,
  "row_count" integer NOT NULL,
  "captured_at" timestamp with time zone,
  "notes" varchar(2000),
  "uploaded_by" uuid,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "member_workbook_imports" ADD CONSTRAINT "member_workbook_imports_uploaded_by_officer_accounts_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."officer_accounts"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "member_workbook_sha_uidx" ON "member_workbook_imports" USING btree ("sha256");
