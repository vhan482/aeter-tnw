CREATE TABLE "league_whale_tags" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "guild" varchar(128) NOT NULL,
  "player" varchar(128) NOT NULL,
  "marked" boolean DEFAULT true NOT NULL,
  "updated_by" uuid,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "league_whale_tags" ADD CONSTRAINT "league_whale_tags_updated_by_officer_accounts_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."officer_accounts"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "league_whale_identity_uidx" ON "league_whale_tags" USING btree ("guild","player");
