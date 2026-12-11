import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTaskNextStep1780000000005 implements MigrationInterface {
  async up(queryRunner: QueryRunner) {
    await queryRunner.query('ALTER TABLE "tasks" ADD "nextStep" varchar(240)');
  }

  async down(queryRunner: QueryRunner) {
    await queryRunner.query('ALTER TABLE "tasks" DROP COLUMN "nextStep"');
  }
}
