import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddFocusCheckpoints1780000000006 implements MigrationInterface {
  async up(queryRunner: QueryRunner) {
    await queryRunner.query(`
      ALTER TABLE "tasks" ADD "focusRemainingMs" integer
        CHECK ("focusRemainingMs" BETWEEN 1 AND 86400000);
      CREATE TABLE "focus_checkpoints" (
        "id" serial PRIMARY KEY,
        "taskId" integer NOT NULL REFERENCES "tasks"("id") ON DELETE CASCADE,
        "attemptId" uuid NOT NULL,
        "note" varchar(240),
        "remainingMs" integer NOT NULL CHECK ("remainingMs" BETWEEN 0 AND 86400000),
        "completed" boolean NOT NULL,
        "createdAt" timestamptz NOT NULL DEFAULT now(),
        UNIQUE ("taskId", "attemptId")
      );
      CREATE INDEX "IDX_focus_checkpoints_task_order" ON "focus_checkpoints" ("taskId", "id");
      INSERT INTO "focus_checkpoints" ("taskId", "attemptId", "note", "remainingMs", "completed", "createdAt")
        SELECT "id", gen_random_uuid(), "nextStep", 0, false, "updatedAt"
        FROM "tasks"
        WHERE "nextStep" IS NOT NULL;
    `);
  }

  async down(queryRunner: QueryRunner) {
    await queryRunner.query('DROP TABLE "focus_checkpoints"');
    await queryRunner.query(
      'ALTER TABLE "tasks" DROP COLUMN "focusRemainingMs"',
    );
  }
}
