import type { MigrationInterface, QueryRunner } from 'typeorm';

export class EmailHtml1795886904908 implements MigrationInterface {
  name = 'EmailHtml1795886904908';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "email_outbox" ADD "html" text`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "email_outbox" DROP COLUMN "html"`);
  }
}
