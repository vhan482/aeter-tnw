CREATE TABLE "opponent_guilds" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "source_label" varchar(128) NOT NULL,
  "server_name" varchar(128),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "opponent_encounter_links" (
  "workbook_id" uuid PRIMARY KEY NOT NULL,
  "guild_id" uuid NOT NULL,
  "observed_label" varchar(128) NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "opponent_guilds_source_label_uidx" ON "opponent_guilds" USING btree ("source_label");
--> statement-breakpoint
CREATE INDEX "opponent_encounter_links_guild_idx" ON "opponent_encounter_links" USING btree ("guild_id");
--> statement-breakpoint
ALTER TABLE "opponent_encounter_links" ADD CONSTRAINT "opponent_encounter_links_workbook_id_league_workbook_imports_id_fk" FOREIGN KEY ("workbook_id") REFERENCES "public"."league_workbook_imports"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "opponent_encounter_links" ADD CONSTRAINT "opponent_encounter_links_guild_id_opponent_guilds_id_fk" FOREIGN KEY ("guild_id") REFERENCES "public"."opponent_guilds"("id") ON DELETE restrict ON UPDATE no action;
