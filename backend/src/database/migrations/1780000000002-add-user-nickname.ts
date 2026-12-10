import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUserNickname1780000000002 implements MigrationInterface {
  async up(queryRunner: QueryRunner) {
    await queryRunner.query('ALTER TABLE "users" ADD "nickname" varchar(40)');
  }

  async down(queryRunner: QueryRunner) {
    await queryRunner.query('ALTER TABLE "users" DROP COLUMN "nickname"');
  }
}
