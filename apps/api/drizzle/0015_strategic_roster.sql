CREATE TABLE "roster_plans" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" varchar(80) NOT NULL,
  "event_on" date NOT NULL,
  "main_capacity" integer DEFAULT 60 NOT NULL,
  "sub_capacity" integer DEFAULT 90 NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  "created_by" uuid,
  "updated_by" uuid,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "archived_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "roster_parties" (
  "id" uuid PRIMARY KEY NOT NULL,
  "plan_id" uuid NOT NULL,
  "name" varchar(80) NOT NULL,
  "field" varchar(12) NOT NULL,
  "raid" varchar(80),
  "capacity" integer NOT NULL,
  "ordinal" integer NOT NULL,
  "leader_id" uuid
);
--> statement-breakpoint
CREATE TABLE "roster_assignments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "plan_id" uuid NOT NULL,
  "party_id" uuid NOT NULL,
  "member_id" uuid NOT NULL,
  "ordinal" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "roster_plan_history" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "plan_id" uuid NOT NULL,
  "version" integer NOT NULL,
  "actor_id" uuid,
  "action" varchar(24) NOT NULL,
  "snapshot" jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "roster_plans_event_idx" ON "roster_plans" USING btree ("event_on");
--> statement-breakpoint
CREATE UNIQUE INDEX "roster_parties_plan_id_uidx" ON "roster_parties" USING btree ("plan_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX "roster_assignments_plan_member_uidx" ON "roster_assignments" USING btree ("plan_id","member_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "roster_plan_history_version_uidx" ON "roster_plan_history" USING btree ("plan_id","version");
--> statement-breakpoint
ALTER TABLE "roster_plans" ADD CONSTRAINT "roster_plans_created_by_officer_accounts_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."officer_accounts"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "roster_plans" ADD CONSTRAINT "roster_plans_updated_by_officer_accounts_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."officer_accounts"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "roster_parties" ADD CONSTRAINT "roster_parties_plan_id_roster_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."roster_plans"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "roster_parties" ADD CONSTRAINT "roster_parties_leader_id_members_id_fk" FOREIGN KEY ("leader_id") REFERENCES "public"."members"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "roster_assignments" ADD CONSTRAINT "roster_assignments_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "roster_assignments" ADD CONSTRAINT "roster_assignments_plan_party_fk" FOREIGN KEY ("plan_id","party_id") REFERENCES "public"."roster_parties"("plan_id","id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "roster_plan_history" ADD CONSTRAINT "roster_plan_history_plan_id_roster_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."roster_plans"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "roster_plan_history" ADD CONSTRAINT "roster_plan_history_actor_id_officer_accounts_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."officer_accounts"("id") ON DELETE set null ON UPDATE no action;
