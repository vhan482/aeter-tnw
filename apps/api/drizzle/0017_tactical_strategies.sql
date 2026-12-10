CREATE TABLE "tactical_strategy_revisions" (
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
 "strategy_id" uuid NOT NULL,
 "version" integer NOT NULL,
 "name" varchar(80) NOT NULL,
 "context" varchar(500) NOT NULL,
 "formation_revision_id" uuid,
 "boards" jsonb NOT NULL,
 "actor_id" uuid,
 "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "tactical_strategy_version_uidx" ON "tactical_strategy_revisions" USING btree ("strategy_id","version");
--> statement-breakpoint
ALTER TABLE "tactical_strategy_revisions" ADD CONSTRAINT "tactical_strategy_formation_fk" FOREIGN KEY ("formation_revision_id") REFERENCES "public"."roster_plan_history"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "tactical_strategy_revisions" ADD CONSTRAINT "tactical_strategy_actor_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."officer_accounts"("id") ON DELETE set null ON UPDATE no action;
