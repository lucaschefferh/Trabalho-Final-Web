import type { MigrationInterface, QueryRunner } from 'typeorm';

export class ConfirmCode1795888743751 implements MigrationInterface {
  name = 'ConfirmCode1795888743751';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "email_verification_tokens" ADD "attempts" integer NOT NULL DEFAULT '0'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "email_verification_tokens" DROP COLUMN "attempts"`,
    );
  }
}
