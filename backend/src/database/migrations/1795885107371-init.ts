import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Init1795885107371 implements MigrationInterface {
  name = 'Init1795885107371';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "users" ("id" character varying(40) NOT NULL, "name" text NOT NULL, "email" text NOT NULL, "phone" text NOT NULL, "passwordHash" text NOT NULL, "role" character varying(20) NOT NULL, "emailVerified" boolean NOT NULL DEFAULT false, "active" boolean NOT NULL DEFAULT true, "deletedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "addresses" ("id" character varying(40) NOT NULL, "userId" character varying(40) NOT NULL, "cep" text NOT NULL, "neighborhood" text NOT NULL, "street" text NOT NULL, "number" text NOT NULL, "complement" text, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_745d8f43d3af10ab8247465e450" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_95c93a584de49f0b0e13f75363" ON "addresses"  ("userId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "refresh_tokens" ("id" character varying(40) NOT NULL, "userId" character varying(40) NOT NULL, "tokenHash" text NOT NULL, "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, "usedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_7d8bee0204106019488c4c50ffa" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_610102b60fea1455310ccd299d" ON "refresh_tokens"  ("userId") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_c25bc63d248ca90e8dcc1d92d0" ON "refresh_tokens"  ("tokenHash") `,
    );
    await queryRunner.query(
      `CREATE TABLE "email_verification_tokens" ("id" character varying(40) NOT NULL, "userId" character varying(40) NOT NULL, "tokenHash" text NOT NULL, "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, "usedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_417a095bbed21c2369a6a01ab9a" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_10f285d038feb767bf7c2da14b" ON "email_verification_tokens"  ("userId") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_90489f8f3368c45f461e90efbe" ON "email_verification_tokens"  ("tokenHash") `,
    );
    await queryRunner.query(
      `CREATE TABLE "password_reset_tokens" ("id" character varying(40) NOT NULL, "userId" character varying(40) NOT NULL, "tokenHash" text NOT NULL, "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, "usedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_d16bebd73e844c48bca50ff8d3d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_d6a19d4b4f6c62dcd29daa497e" ON "password_reset_tokens"  ("userId") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_1143abb8c3fad8b06dd857a8c9" ON "password_reset_tokens"  ("tokenHash") `,
    );
    await queryRunner.query(
      `CREATE TABLE "email_outbox" ("id" SERIAL NOT NULL, "recipient" text NOT NULL, "subject" text NOT NULL, "body" text NOT NULL, "state" character varying(10) NOT NULL DEFAULT 'PENDENTE', "attempts" integer NOT NULL DEFAULT '0', "nextAttemptAt" TIMESTAMP WITH TIME ZONE NOT NULL, "sentAt" TIMESTAMP WITH TIME ZONE, "lastError" text, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_b6fbfc201f705fbf1ac87bd7197" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_7a5a02e65843c30487c40c3ca0" ON "email_outbox"  ("state", "nextAttemptAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "categories" ("id" character varying(40) NOT NULL, "name" text NOT NULL, "position" SERIAL NOT NULL, CONSTRAINT "PK_24dbc6126a28ff948da33e97d3b" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "menu_items" ("id" character varying(40) NOT NULL, "categoryId" character varying(40) NOT NULL, "name" text NOT NULL, "description" text NOT NULL, "priceCents" integer NOT NULL, "imageUrl" text, "stock" integer NOT NULL, "active" boolean NOT NULL DEFAULT true, "optionGroups" jsonb NOT NULL, "addons" jsonb NOT NULL, "removableIngredients" jsonb NOT NULL, "position" SERIAL NOT NULL, CONSTRAINT "PK_57e6188f929e5dc6919168620c8" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_d56e5ccc298e8bf721f75a7eb9" ON "menu_items"  ("categoryId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "delivery_zones" ("id" character varying(40) NOT NULL, "name" text NOT NULL, "km" double precision NOT NULL, "cepPrefix" text, "position" integer NOT NULL, CONSTRAINT "PK_88bc4c12be62436a61930cf34a9" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "delivery_fee_bands" ("id" SERIAL NOT NULL, "upToKm" double precision NOT NULL, "feeCents" integer NOT NULL, CONSTRAINT "PK_3483af104e97e2a4a5f81a7f05e" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "store_settings" ("id" integer NOT NULL, "freeShippingMinCents" integer NOT NULL, CONSTRAINT "PK_4da44f346b360f378f1489b6199" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "opening_hours" ("day" integer NOT NULL, "closed" boolean NOT NULL DEFAULT false, "open" character varying(5) NOT NULL, "close" character varying(5) NOT NULL, CONSTRAINT "PK_4abe4f366f55f987e69fdcda87b" PRIMARY KEY ("day"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "coupons" ("id" character varying(40) NOT NULL, "code" text NOT NULL, "kind" character varying(10) NOT NULL, "value" integer NOT NULL, "capCents" integer, "minOrderCents" integer NOT NULL, "freeShipping" boolean NOT NULL DEFAULT false, "startsAt" date NOT NULL, "expiresAt" date NOT NULL, "maxUses" integer NOT NULL, "maxUsesPerCustomer" integer NOT NULL, "used" integer NOT NULL DEFAULT '0', "active" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "UQ_e025109230e82925843f2a14c48" UNIQUE ("code"), CONSTRAINT "PK_d7ea8864a0150183770f3e9a8cb" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "orders" ("id" character varying(40) NOT NULL, "number" SERIAL NOT NULL, "customerId" character varying(40) NOT NULL, "customerName" text NOT NULL, "courierId" character varying(40), "courierName" text, "status" character varying(30) NOT NULL, "paymentStatus" character varying(20) NOT NULL, "subtotalCents" integer NOT NULL, "discountCents" integer NOT NULL, "deliveryFeeCents" integer NOT NULL, "freeShipping" boolean NOT NULL DEFAULT false, "totalCents" integer NOT NULL, "couponCode" text, "address" jsonb NOT NULL, "expiresAt" TIMESTAMP WITH TIME ZONE, "paidAt" TIMESTAMP WITH TIME ZONE, "readyAt" TIMESTAMP WITH TIME ZONE, "statusChangedAt" TIMESTAMP WITH TIME ZONE NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "UQ_4e174e347d448617acdf98fef0d" UNIQUE ("number"), CONSTRAINT "PK_710e2d4957aa5878dfe94e4ac2f" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_e5de51ca888d8b1f5ac25799dd" ON "orders"  ("customerId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_76eaffec5e36a04bbf3bf54914" ON "orders"  ("courierId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_775c9f06fc27ae3ff8fb26f2c4" ON "orders"  ("status") `,
    );
    await queryRunner.query(
      `CREATE TABLE "order_lines" ("id" SERIAL NOT NULL, "orderId" character varying(40) NOT NULL, "itemId" character varying(40) NOT NULL, "itemName" text NOT NULL, "imageUrl" text, "quantity" integer NOT NULL, "unitPriceCents" integer NOT NULL, "choiceIds" jsonb NOT NULL, "addonIds" jsonb NOT NULL, "choices" jsonb NOT NULL, "addons" jsonb NOT NULL, "removedIngredients" jsonb NOT NULL, "note" text, CONSTRAINT "PK_627dcd7f1d707de4df241b2da6b" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_307e8091afc1a959953d06d5ad" ON "order_lines"  ("orderId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "order_status_history" ("id" SERIAL NOT NULL, "orderId" character varying(40) NOT NULL, "from" character varying(30), "to" character varying(30) NOT NULL, "at" TIMESTAMP WITH TIME ZONE NOT NULL, "by" text NOT NULL, "byUserId" character varying(40), CONSTRAINT "PK_e6c66d853f155531985fc4f6ec8" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_689db3835e5550e68d26ca3267" ON "order_status_history"  ("orderId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "payments" ("id" SERIAL NOT NULL, "orderId" character varying(40) NOT NULL, "method" character varying(10) NOT NULL, "status" character varying(20) NOT NULL, "amountCents" integer NOT NULL, "gatewayRef" text NOT NULL, "refundedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_197ab7af18c93fbb0c9b28b4a59" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_af929a5f2a400fdb6913b4967e" ON "payments"  ("orderId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "coupon_usages" ("id" SERIAL NOT NULL, "couponId" character varying(40) NOT NULL, "userId" character varying(40) NOT NULL, "orderId" character varying(40) NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "UQ_131640403c2fdd7a65ab7218873" UNIQUE ("orderId"), CONSTRAINT "PK_01ff9a1cac559c4ae2e4179d0a3" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_803698570aee440e55af7d6a54" ON "coupon_usages"  ("couponId", "userId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "reviews" ("id" SERIAL NOT NULL, "orderId" character varying(40) NOT NULL, "target" character varying(10) NOT NULL, "rating" integer NOT NULL, "comment" text, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "UQ_49e1ed9d55f86879ca31f5cba5b" UNIQUE ("orderId", "target"), CONSTRAINT "PK_231ae565c273ee700b283f15c1d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "addresses" ADD CONSTRAINT "FK_95c93a584de49f0b0e13f753630" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "refresh_tokens" ADD CONSTRAINT "FK_610102b60fea1455310ccd299de" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "email_verification_tokens" ADD CONSTRAINT "FK_10f285d038feb767bf7c2da14b3" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "FK_d6a19d4b4f6c62dcd29daa497e2" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "menu_items" ADD CONSTRAINT "FK_d56e5ccc298e8bf721f75a7eb96" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "orders" ADD CONSTRAINT "FK_e5de51ca888d8b1f5ac25799dd1" FOREIGN KEY ("customerId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "orders" ADD CONSTRAINT "FK_76eaffec5e36a04bbf3bf549146" FOREIGN KEY ("courierId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "order_lines" ADD CONSTRAINT "FK_307e8091afc1a959953d06d5ad1" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "order_status_history" ADD CONSTRAINT "FK_689db3835e5550e68d26ca32676" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "payments" ADD CONSTRAINT "FK_af929a5f2a400fdb6913b4967e1" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "coupon_usages" ADD CONSTRAINT "FK_a7b422cc0dbf863671255eaad57" FOREIGN KEY ("couponId") REFERENCES "coupons"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "coupon_usages" ADD CONSTRAINT "FK_f526503f2419217d16794648f29" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "coupon_usages" ADD CONSTRAINT "FK_131640403c2fdd7a65ab7218873" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "reviews" ADD CONSTRAINT "FK_53a68dc905777554b7f702791fa" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    // Numeração visível dos pedidos começa em 1001.
    await queryRunner.query(
      `ALTER SEQUENCE "orders_number_seq" RESTART WITH 1001`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "reviews" DROP CONSTRAINT "FK_53a68dc905777554b7f702791fa"`,
    );
    await queryRunner.query(
      `ALTER TABLE "coupon_usages" DROP CONSTRAINT "FK_131640403c2fdd7a65ab7218873"`,
    );
    await queryRunner.query(
      `ALTER TABLE "coupon_usages" DROP CONSTRAINT "FK_f526503f2419217d16794648f29"`,
    );
    await queryRunner.query(
      `ALTER TABLE "coupon_usages" DROP CONSTRAINT "FK_a7b422cc0dbf863671255eaad57"`,
    );
    await queryRunner.query(
      `ALTER TABLE "payments" DROP CONSTRAINT "FK_af929a5f2a400fdb6913b4967e1"`,
    );
    await queryRunner.query(
      `ALTER TABLE "order_status_history" DROP CONSTRAINT "FK_689db3835e5550e68d26ca32676"`,
    );
    await queryRunner.query(
      `ALTER TABLE "order_lines" DROP CONSTRAINT "FK_307e8091afc1a959953d06d5ad1"`,
    );
    await queryRunner.query(
      `ALTER TABLE "orders" DROP CONSTRAINT "FK_76eaffec5e36a04bbf3bf549146"`,
    );
    await queryRunner.query(
      `ALTER TABLE "orders" DROP CONSTRAINT "FK_e5de51ca888d8b1f5ac25799dd1"`,
    );
    await queryRunner.query(
      `ALTER TABLE "menu_items" DROP CONSTRAINT "FK_d56e5ccc298e8bf721f75a7eb96"`,
    );
    await queryRunner.query(
      `ALTER TABLE "password_reset_tokens" DROP CONSTRAINT "FK_d6a19d4b4f6c62dcd29daa497e2"`,
    );
    await queryRunner.query(
      `ALTER TABLE "email_verification_tokens" DROP CONSTRAINT "FK_10f285d038feb767bf7c2da14b3"`,
    );
    await queryRunner.query(
      `ALTER TABLE "refresh_tokens" DROP CONSTRAINT "FK_610102b60fea1455310ccd299de"`,
    );
    await queryRunner.query(
      `ALTER TABLE "addresses" DROP CONSTRAINT "FK_95c93a584de49f0b0e13f753630"`,
    );
    await queryRunner.query(`DROP TABLE "reviews"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_803698570aee440e55af7d6a54"`,
    );
    await queryRunner.query(`DROP TABLE "coupon_usages"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_af929a5f2a400fdb6913b4967e"`,
    );
    await queryRunner.query(`DROP TABLE "payments"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_689db3835e5550e68d26ca3267"`,
    );
    await queryRunner.query(`DROP TABLE "order_status_history"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_307e8091afc1a959953d06d5ad"`,
    );
    await queryRunner.query(`DROP TABLE "order_lines"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_775c9f06fc27ae3ff8fb26f2c4"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_76eaffec5e36a04bbf3bf54914"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_e5de51ca888d8b1f5ac25799dd"`,
    );
    await queryRunner.query(`DROP TABLE "orders"`);
    await queryRunner.query(`DROP TABLE "coupons"`);
    await queryRunner.query(`DROP TABLE "opening_hours"`);
    await queryRunner.query(`DROP TABLE "store_settings"`);
    await queryRunner.query(`DROP TABLE "delivery_fee_bands"`);
    await queryRunner.query(`DROP TABLE "delivery_zones"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_d56e5ccc298e8bf721f75a7eb9"`,
    );
    await queryRunner.query(`DROP TABLE "menu_items"`);
    await queryRunner.query(`DROP TABLE "categories"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_7a5a02e65843c30487c40c3ca0"`,
    );
    await queryRunner.query(`DROP TABLE "email_outbox"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_1143abb8c3fad8b06dd857a8c9"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_d6a19d4b4f6c62dcd29daa497e"`,
    );
    await queryRunner.query(`DROP TABLE "password_reset_tokens"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_90489f8f3368c45f461e90efbe"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_10f285d038feb767bf7c2da14b"`,
    );
    await queryRunner.query(`DROP TABLE "email_verification_tokens"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_c25bc63d248ca90e8dcc1d92d0"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_610102b60fea1455310ccd299d"`,
    );
    await queryRunner.query(`DROP TABLE "refresh_tokens"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_95c93a584de49f0b0e13f75363"`,
    );
    await queryRunner.query(`DROP TABLE "addresses"`);
    await queryRunner.query(`DROP TABLE "users"`);
  }
}
