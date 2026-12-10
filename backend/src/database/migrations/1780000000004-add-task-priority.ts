import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTaskPriority1780000000004 implements MigrationInterface {
  async up(queryRunner: QueryRunner) {
    await queryRunner.query(`
      ALTER TABLE "tasks" ADD "priority" varchar(6) NOT NULL DEFAULT 'medium';
      ALTER TABLE "tasks" ADD CONSTRAINT "CHK_tasks_priority"
        CHECK ("priority" IN ('low', 'medium', 'high'));
    `);
  }

  async down(queryRunner: QueryRunner) {
    await queryRunner.query('ALTER TABLE "tasks" DROP COLUMN "priority"');
  }
}
