CREATE TABLE "mirror_benchmark_policies" (
 "version" integer PRIMARY KEY NOT NULL,
 "policy" jsonb NOT NULL,
 "updated_by" uuid,
 "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "mirror_benchmark_policies" ADD CONSTRAINT "mirror_benchmark_policies_updated_by_officer_accounts_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."officer_accounts"("id") ON DELETE set null ON UPDATE no action;
