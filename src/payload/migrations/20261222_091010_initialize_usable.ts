import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE SCHEMA IF NOT EXISTS "usable_payload";
   CREATE TYPE "usable_payload"."enum_team_role" AS ENUM('Designer', 'Developer');
  CREATE TYPE "usable_payload"."enum_studies_method" AS ENUM('interview', 'unmoderated');
  CREATE TYPE "usable_payload"."enum_interviews_status" AS ENUM('scheduled', 'in-progress', 'completed', 'cancelled');
  CREATE TYPE "usable_payload"."enum_observations_ref_kind" AS ENUM('interview', 'session', 'general');
  CREATE TYPE "usable_payload"."enum_insights_confidence" AS ENUM('Low', 'Medium', 'High');
  CREATE TYPE "usable_payload"."enum_findings_severity" AS ENUM('Low', 'Medium', 'High');
  CREATE TYPE "usable_payload"."enum_findings_state" AS ENUM('open', 'assigned', 'fixed', 'verified', 'wontfix');
  CREATE TABLE "usable_payload"."users_sessions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"created_at" timestamp(3) with time zone,
  	"expires_at" timestamp(3) with time zone NOT NULL
  );
  
  CREATE TABLE "usable_payload"."users" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"email" varchar NOT NULL,
  	"reset_password_token" varchar,
  	"reset_password_expiration" timestamp(3) with time zone,
  	"salt" varchar,
  	"hash" varchar,
  	"reset_password_requested_at" timestamp(3) with time zone,
  	"login_attempts" numeric DEFAULT 0,
  	"lock_until" timestamp(3) with time zone
  );
  
  CREATE TABLE "usable_payload"."projects" (
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"description" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "usable_payload"."team" (
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"role" "usable_payload"."enum_team_role" NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "usable_payload"."studies" (
  	"id" varchar PRIMARY KEY NOT NULL,
  	"project_id" varchar NOT NULL,
  	"method" "usable_payload"."enum_studies_method" NOT NULL,
  	"name" varchar NOT NULL,
  	"environment" varchar,
  	"target" varchar,
  	"target_n" numeric,
  	"objective" varchar,
  	"questions" varchar,
  	"audience" varchar,
  	"duration" numeric,
  	"welcome" varchar,
  	"consent" varchar,
  	"thanks" varchar,
  	"status" varchar,
  	"rounds" jsonb,
  	"funnel" jsonb,
  	"ai_features" jsonb,
  	"tasks" jsonb,
  	"guide" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "usable_payload"."participants" (
  	"id" varchar PRIMARY KEY NOT NULL,
  	"study_id" varchar NOT NULL,
  	"name" varchar NOT NULL,
  	"segment" varchar,
  	"status" varchar,
  	"notes" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "usable_payload"."interviews" (
  	"id" varchar PRIMARY KEY NOT NULL,
  	"study_id" varchar NOT NULL,
  	"participant_id" varchar NOT NULL,
  	"status" "usable_payload"."enum_interviews_status" NOT NULL,
  	"scheduled_for" varchar,
  	"link" varchar,
  	"consent" boolean DEFAULT false,
  	"elapsed" numeric,
  	"timer_start" numeric,
  	"asked" jsonb,
  	"summary" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "usable_payload"."observations" (
  	"id" varchar PRIMARY KEY NOT NULL,
  	"study_id" varchar NOT NULL,
  	"ref_kind" "usable_payload"."enum_observations_ref_kind" NOT NULL,
  	"ref_id" varchar,
  	"sec" numeric,
  	"tag" varchar NOT NULL,
  	"text" varchar,
  	"qid" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "usable_payload"."insights" (
  	"id" varchar PRIMARY KEY NOT NULL,
  	"study_id" varchar NOT NULL,
  	"title" varchar NOT NULL,
  	"detail" varchar,
  	"confidence" "usable_payload"."enum_insights_confidence" NOT NULL,
  	"observation_ids" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "usable_payload"."findings" (
  	"id" varchar PRIMARY KEY NOT NULL,
  	"project_id" varchar NOT NULL,
  	"study_id" varchar,
  	"session_id" varchar,
  	"sec" numeric,
  	"source_key" varchar,
  	"theme" varchar,
  	"severity" "usable_payload"."enum_findings_severity" NOT NULL,
  	"status" varchar,
  	"state" "usable_payload"."enum_findings_state" NOT NULL,
  	"impact" numeric,
  	"frequency" numeric,
  	"confidence" numeric,
  	"title" varchar NOT NULL,
  	"detail" varchar,
  	"recommendation" varchar,
  	"cause" varchar,
  	"assignee_id" varchar,
  	"assigned_at" varchar,
  	"due" varchar,
  	"assign_note" varchar,
  	"baseline_round" varchar,
  	"target" numeric,
  	"expected" varchar,
  	"change" varchar,
  	"fixed_in" jsonb,
  	"resolution" varchar,
  	"observation_ids" jsonb,
  	"insight_id" varchar,
  	"history" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "usable_payload"."cohorts" (
  	"id" varchar PRIMARY KEY NOT NULL,
  	"project_id" varchar NOT NULL,
  	"name" varchar NOT NULL,
  	"filters" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "usable_payload"."sessions" (
  	"id" varchar PRIMARY KEY NOT NULL,
  	"study_id" varchar NOT NULL,
  	"round" varchar,
  	"device" varchar,
  	"experience" varchar,
  	"duration" numeric,
  	"tasks" jsonb,
  	"seq" jsonb,
  	"comment" jsonb,
  	"steps" jsonb,
  	"path" jsonb,
  	"events" jsonb,
  	"ai" jsonb,
  	"ai_enabled" boolean DEFAULT false,
  	"ai_reach" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "usable_payload"."payload_kv" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"data" jsonb NOT NULL
  );
  
  CREATE TABLE "usable_payload"."payload_locked_documents" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"global_slug" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "usable_payload"."payload_locked_documents_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer,
  	"projects_id" varchar,
  	"team_id" varchar,
  	"studies_id" varchar,
  	"participants_id" varchar,
  	"interviews_id" varchar,
  	"observations_id" varchar,
  	"insights_id" varchar,
  	"findings_id" varchar,
  	"cohorts_id" varchar,
  	"sessions_id" varchar
  );
  
  CREATE TABLE "usable_payload"."payload_preferences" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar,
  	"value" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "usable_payload"."payload_preferences_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer
  );
  
  CREATE TABLE "usable_payload"."payload_migrations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"batch" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "usable_payload"."usable_settings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"dismissed" jsonb,
  	"ai_prices" jsonb,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "usable_payload"."users_sessions" ADD CONSTRAINT "users_sessions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "usable_payload"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "usable_payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "usable_payload"."payload_locked_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "usable_payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "usable_payload"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "usable_payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_projects_fk" FOREIGN KEY ("projects_id") REFERENCES "usable_payload"."projects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "usable_payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_team_fk" FOREIGN KEY ("team_id") REFERENCES "usable_payload"."team"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "usable_payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_studies_fk" FOREIGN KEY ("studies_id") REFERENCES "usable_payload"."studies"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "usable_payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_participants_fk" FOREIGN KEY ("participants_id") REFERENCES "usable_payload"."participants"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "usable_payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_interviews_fk" FOREIGN KEY ("interviews_id") REFERENCES "usable_payload"."interviews"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "usable_payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_observations_fk" FOREIGN KEY ("observations_id") REFERENCES "usable_payload"."observations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "usable_payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_insights_fk" FOREIGN KEY ("insights_id") REFERENCES "usable_payload"."insights"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "usable_payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_findings_fk" FOREIGN KEY ("findings_id") REFERENCES "usable_payload"."findings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "usable_payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_cohorts_fk" FOREIGN KEY ("cohorts_id") REFERENCES "usable_payload"."cohorts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "usable_payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_sessions_fk" FOREIGN KEY ("sessions_id") REFERENCES "usable_payload"."sessions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "usable_payload"."payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "usable_payload"."payload_preferences"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "usable_payload"."payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "usable_payload"."users"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "users_sessions_order_idx" ON "usable_payload"."users_sessions" USING btree ("_order");
  CREATE INDEX "users_sessions_parent_id_idx" ON "usable_payload"."users_sessions" USING btree ("_parent_id");
  CREATE INDEX "users_updated_at_idx" ON "usable_payload"."users" USING btree ("updated_at");
  CREATE INDEX "users_created_at_idx" ON "usable_payload"."users" USING btree ("created_at");
  CREATE UNIQUE INDEX "users_email_idx" ON "usable_payload"."users" USING btree ("email");
  CREATE INDEX "projects_updated_at_idx" ON "usable_payload"."projects" USING btree ("updated_at");
  CREATE INDEX "projects_created_at_idx" ON "usable_payload"."projects" USING btree ("created_at");
  CREATE INDEX "team_updated_at_idx" ON "usable_payload"."team" USING btree ("updated_at");
  CREATE INDEX "team_created_at_idx" ON "usable_payload"."team" USING btree ("created_at");
  CREATE INDEX "studies_project_id_idx" ON "usable_payload"."studies" USING btree ("project_id");
  CREATE INDEX "studies_updated_at_idx" ON "usable_payload"."studies" USING btree ("updated_at");
  CREATE INDEX "studies_created_at_idx" ON "usable_payload"."studies" USING btree ("created_at");
  CREATE INDEX "participants_study_id_idx" ON "usable_payload"."participants" USING btree ("study_id");
  CREATE INDEX "participants_updated_at_idx" ON "usable_payload"."participants" USING btree ("updated_at");
  CREATE INDEX "participants_created_at_idx" ON "usable_payload"."participants" USING btree ("created_at");
  CREATE INDEX "interviews_study_id_idx" ON "usable_payload"."interviews" USING btree ("study_id");
  CREATE INDEX "interviews_updated_at_idx" ON "usable_payload"."interviews" USING btree ("updated_at");
  CREATE INDEX "interviews_created_at_idx" ON "usable_payload"."interviews" USING btree ("created_at");
  CREATE INDEX "observations_study_id_idx" ON "usable_payload"."observations" USING btree ("study_id");
  CREATE INDEX "observations_updated_at_idx" ON "usable_payload"."observations" USING btree ("updated_at");
  CREATE INDEX "observations_created_at_idx" ON "usable_payload"."observations" USING btree ("created_at");
  CREATE INDEX "insights_study_id_idx" ON "usable_payload"."insights" USING btree ("study_id");
  CREATE INDEX "insights_updated_at_idx" ON "usable_payload"."insights" USING btree ("updated_at");
  CREATE INDEX "insights_created_at_idx" ON "usable_payload"."insights" USING btree ("created_at");
  CREATE INDEX "findings_project_id_idx" ON "usable_payload"."findings" USING btree ("project_id");
  CREATE INDEX "findings_study_id_idx" ON "usable_payload"."findings" USING btree ("study_id");
  CREATE INDEX "findings_updated_at_idx" ON "usable_payload"."findings" USING btree ("updated_at");
  CREATE INDEX "findings_created_at_idx" ON "usable_payload"."findings" USING btree ("created_at");
  CREATE INDEX "cohorts_project_id_idx" ON "usable_payload"."cohorts" USING btree ("project_id");
  CREATE INDEX "cohorts_updated_at_idx" ON "usable_payload"."cohorts" USING btree ("updated_at");
  CREATE INDEX "cohorts_created_at_idx" ON "usable_payload"."cohorts" USING btree ("created_at");
  CREATE INDEX "sessions_study_id_idx" ON "usable_payload"."sessions" USING btree ("study_id");
  CREATE INDEX "sessions_updated_at_idx" ON "usable_payload"."sessions" USING btree ("updated_at");
  CREATE INDEX "sessions_created_at_idx" ON "usable_payload"."sessions" USING btree ("created_at");
  CREATE UNIQUE INDEX "payload_kv_key_idx" ON "usable_payload"."payload_kv" USING btree ("key");
  CREATE INDEX "payload_locked_documents_global_slug_idx" ON "usable_payload"."payload_locked_documents" USING btree ("global_slug");
  CREATE INDEX "payload_locked_documents_updated_at_idx" ON "usable_payload"."payload_locked_documents" USING btree ("updated_at");
  CREATE INDEX "payload_locked_documents_created_at_idx" ON "usable_payload"."payload_locked_documents" USING btree ("created_at");
  CREATE INDEX "payload_locked_documents_rels_order_idx" ON "usable_payload"."payload_locked_documents_rels" USING btree ("order");
  CREATE INDEX "payload_locked_documents_rels_parent_idx" ON "usable_payload"."payload_locked_documents_rels" USING btree ("parent_id");
  CREATE INDEX "payload_locked_documents_rels_path_idx" ON "usable_payload"."payload_locked_documents_rels" USING btree ("path");
  CREATE INDEX "payload_locked_documents_rels_users_id_idx" ON "usable_payload"."payload_locked_documents_rels" USING btree ("users_id");
  CREATE INDEX "payload_locked_documents_rels_projects_id_idx" ON "usable_payload"."payload_locked_documents_rels" USING btree ("projects_id");
  CREATE INDEX "payload_locked_documents_rels_team_id_idx" ON "usable_payload"."payload_locked_documents_rels" USING btree ("team_id");
  CREATE INDEX "payload_locked_documents_rels_studies_id_idx" ON "usable_payload"."payload_locked_documents_rels" USING btree ("studies_id");
  CREATE INDEX "payload_locked_documents_rels_participants_id_idx" ON "usable_payload"."payload_locked_documents_rels" USING btree ("participants_id");
  CREATE INDEX "payload_locked_documents_rels_interviews_id_idx" ON "usable_payload"."payload_locked_documents_rels" USING btree ("interviews_id");
  CREATE INDEX "payload_locked_documents_rels_observations_id_idx" ON "usable_payload"."payload_locked_documents_rels" USING btree ("observations_id");
  CREATE INDEX "payload_locked_documents_rels_insights_id_idx" ON "usable_payload"."payload_locked_documents_rels" USING btree ("insights_id");
  CREATE INDEX "payload_locked_documents_rels_findings_id_idx" ON "usable_payload"."payload_locked_documents_rels" USING btree ("findings_id");
  CREATE INDEX "payload_locked_documents_rels_cohorts_id_idx" ON "usable_payload"."payload_locked_documents_rels" USING btree ("cohorts_id");
  CREATE INDEX "payload_locked_documents_rels_sessions_id_idx" ON "usable_payload"."payload_locked_documents_rels" USING btree ("sessions_id");
  CREATE INDEX "payload_preferences_key_idx" ON "usable_payload"."payload_preferences" USING btree ("key");
  CREATE INDEX "payload_preferences_updated_at_idx" ON "usable_payload"."payload_preferences" USING btree ("updated_at");
  CREATE INDEX "payload_preferences_created_at_idx" ON "usable_payload"."payload_preferences" USING btree ("created_at");
  CREATE INDEX "payload_preferences_rels_order_idx" ON "usable_payload"."payload_preferences_rels" USING btree ("order");
  CREATE INDEX "payload_preferences_rels_parent_idx" ON "usable_payload"."payload_preferences_rels" USING btree ("parent_id");
  CREATE INDEX "payload_preferences_rels_path_idx" ON "usable_payload"."payload_preferences_rels" USING btree ("path");
  CREATE INDEX "payload_preferences_rels_users_id_idx" ON "usable_payload"."payload_preferences_rels" USING btree ("users_id");
  CREATE INDEX "payload_migrations_updated_at_idx" ON "usable_payload"."payload_migrations" USING btree ("updated_at");
  CREATE INDEX "payload_migrations_created_at_idx" ON "usable_payload"."payload_migrations" USING btree ("created_at");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "usable_payload"."users_sessions" CASCADE;
  DROP TABLE "usable_payload"."users" CASCADE;
  DROP TABLE "usable_payload"."projects" CASCADE;
  DROP TABLE "usable_payload"."team" CASCADE;
  DROP TABLE "usable_payload"."studies" CASCADE;
  DROP TABLE "usable_payload"."participants" CASCADE;
  DROP TABLE "usable_payload"."interviews" CASCADE;
  DROP TABLE "usable_payload"."observations" CASCADE;
  DROP TABLE "usable_payload"."insights" CASCADE;
  DROP TABLE "usable_payload"."findings" CASCADE;
  DROP TABLE "usable_payload"."cohorts" CASCADE;
  DROP TABLE "usable_payload"."sessions" CASCADE;
  DROP TABLE "usable_payload"."payload_kv" CASCADE;
  DROP TABLE "usable_payload"."payload_locked_documents" CASCADE;
  DROP TABLE "usable_payload"."payload_locked_documents_rels" CASCADE;
  DROP TABLE "usable_payload"."payload_preferences" CASCADE;
  DROP TABLE "usable_payload"."payload_preferences_rels" CASCADE;
  DROP TABLE "usable_payload"."payload_migrations" CASCADE;
  DROP TABLE "usable_payload"."usable_settings" CASCADE;
  DROP TYPE "usable_payload"."enum_team_role";
  DROP TYPE "usable_payload"."enum_studies_method";
  DROP TYPE "usable_payload"."enum_interviews_status";
  DROP TYPE "usable_payload"."enum_observations_ref_kind";
  DROP TYPE "usable_payload"."enum_insights_confidence";
  DROP TYPE "usable_payload"."enum_findings_severity";
  DROP TYPE "usable_payload"."enum_findings_state";`)
}
