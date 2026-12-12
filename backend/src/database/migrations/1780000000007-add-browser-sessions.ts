import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddBrowserSessions1780000000007 implements MigrationInterface {
  async up(queryRunner: QueryRunner) {
    await queryRunner.query(`
      CREATE TABLE "browser_sessions" (
        "tokenHash" varchar(64) PRIMARY KEY,
        "userId" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "expiresAt" timestamptz NOT NULL
      );
      CREATE INDEX "IDX_browser_sessions_user_expiry"
        ON "browser_sessions" ("userId", "expiresAt");
    `);
  }

  async down(queryRunner: QueryRunner) {
    await queryRunner.query('DROP TABLE "browser_sessions"');
  }
}
