import type { MigrationInterface, QueryRunner } from 'typeorm';

// Retirada na loja: forma de atendimento do pedido e endereço de retirada nas configurações.
export class Pickup1795890000000 implements MigrationInterface {
  name = 'Pickup1795890000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "orders" ADD "fulfillment" character varying(10) NOT NULL DEFAULT 'ENTREGA'`,
    );
    // Padrão de demonstração (Santa Helena, PR); o admin ajusta em /admin/entrega.
    await queryRunner.query(
      `ALTER TABLE "store_settings" ADD "pickupCep" text NOT NULL DEFAULT '85892-000'`,
    );
    await queryRunner.query(
      `ALTER TABLE "store_settings" ADD "pickupNeighborhood" text NOT NULL DEFAULT 'Centro'`,
    );
    await queryRunner.query(
      `ALTER TABLE "store_settings" ADD "pickupStreet" text NOT NULL DEFAULT 'Avenida Brasil'`,
    );
    await queryRunner.query(
      `ALTER TABLE "store_settings" ADD "pickupNumber" text NOT NULL DEFAULT '1000'`,
    );
    await queryRunner.query(
      `ALTER TABLE "store_settings" ADD "pickupComplement" text`,
    );
    await queryRunner.query(
      `ALTER TABLE "store_settings" ADD "pickupInstructions" text DEFAULT 'Retire no balcão e informe o número do pedido.'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const column of [
      'pickupInstructions',
      'pickupComplement',
      'pickupNumber',
      'pickupStreet',
      'pickupNeighborhood',
      'pickupCep',
    ])
      await queryRunner.query(
        `ALTER TABLE "store_settings" DROP COLUMN "${column}"`,
      );
    await queryRunner.query(`ALTER TABLE "orders" DROP COLUMN "fulfillment"`);
  }
}
