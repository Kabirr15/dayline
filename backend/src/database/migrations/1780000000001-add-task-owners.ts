import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTaskOwners1780000000001 implements MigrationInterface {
  async up(queryRunner: QueryRunner) {
    // Existing tasks have no recorded owners. The transaction preserves them if this check fails.
    await queryRunner.query(`DO $$ BEGIN
      IF EXISTS (SELECT 1 FROM "tasks") THEN
        RAISE EXCEPTION 'Existing tasks require an explicit ownership migration';
      END IF;
    END $$`);
    await queryRunner.query(`CREATE TABLE "users" (
      "id" SERIAL PRIMARY KEY, "email" VARCHAR(254) NOT NULL,
      "passwordHash" VARCHAR NOT NULL,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
      CONSTRAINT "UQ_users_email" UNIQUE ("email")
    )`);
    await queryRunner.query(`ALTER TABLE "tasks" ADD "ownerId" INTEGER NOT NULL,
      ADD CONSTRAINT "FK_tasks_owner" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE CASCADE`);
    await queryRunner.query(
      'CREATE INDEX "IDX_tasks_ownerId" ON "tasks" ("ownerId")',
    );
  }

  async down(queryRunner: QueryRunner) {
    await queryRunner.query('ALTER TABLE "tasks" DROP COLUMN "ownerId"');
    await queryRunner.query('DROP TABLE "users"');
  }
}
