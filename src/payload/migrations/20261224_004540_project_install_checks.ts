import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "usable_payload"."projects" ADD COLUMN "script_url" varchar;
  ALTER TABLE "usable_payload"."projects" ADD COLUMN "checks" jsonb;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "usable_payload"."projects" DROP COLUMN "script_url";
  ALTER TABLE "usable_payload"."projects" DROP COLUMN "checks";`)
}
