import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddWorkspaces1780000000003 implements MigrationInterface {
  async up(queryRunner: QueryRunner) {
    await queryRunner.query(`
      CREATE TABLE "workspaces" (
        "id" SERIAL PRIMARY KEY,
        "name" varchar(48) NOT NULL,
        "ownerId" integer NOT NULL REFERENCES "users" ("id") ON DELETE CASCADE,
        "isDefault" boolean NOT NULL DEFAULT false,
        CONSTRAINT "UQ_workspaces_id_owner" UNIQUE ("id", "ownerId")
      );
      CREATE UNIQUE INDEX "UQ_workspaces_owner_name" ON "workspaces" ("ownerId", lower("name"));
      CREATE UNIQUE INDEX "UQ_workspaces_default_owner" ON "workspaces" ("ownerId") WHERE "isDefault";
      INSERT INTO "workspaces" ("name", "ownerId", "isDefault")
        SELECT 'Personal', "id", true FROM "users";

      ALTER TABLE "tasks" ADD "workspaceId" integer;
      UPDATE "tasks" AS task SET "workspaceId" = workspace."id"
        FROM "workspaces" AS workspace
        WHERE task."ownerId" = workspace."ownerId" AND workspace."isDefault";
      ALTER TABLE "tasks" ALTER COLUMN "workspaceId" SET NOT NULL;
      ALTER TABLE "tasks" ADD CONSTRAINT "FK_tasks_workspace_owner"
        FOREIGN KEY ("workspaceId", "ownerId") REFERENCES "workspaces" ("id", "ownerId") ON DELETE CASCADE;
      CREATE INDEX "IDX_tasks_workspace_owner" ON "tasks" ("workspaceId", "ownerId");
    `);
  }

  async down(queryRunner: QueryRunner) {
    await queryRunner.query('ALTER TABLE "tasks" DROP COLUMN "workspaceId"');
    await queryRunner.query('DROP TABLE "workspaces"');
  }
}
