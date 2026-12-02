/*
  Warnings:

  - You are about to drop the column `hourlyRate` on the `unit_categories` table. All the data in the column will be lost.
  - You are about to drop the column `name` on the `unit_categories` table. All the data in the column will be lost.
  - You are about to drop the column `categoryId` on the `units` table. All the data in the column will be lost.
  - You are about to drop the column `code` on the `units` table. All the data in the column will be lost.
  - You are about to drop the column `createdAt` on the `units` table. All the data in the column will be lost.
  - You are about to drop the column `locationTags` on the `units` table. All the data in the column will be lost.
  - You are about to drop the column `ratingAvg` on the `units` table. All the data in the column will be lost.
  - You are about to drop the column `ratingCount` on the `units` table. All the data in the column will be lost.
  - You are about to drop the column `updatedAt` on the `units` table. All the data in the column will be lost.
  - The values [IN_USE] on the enum `units_status` will be removed. If these variants are still used in the database, this will fail.
  - You are about to drop the column `createdAt` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `memberCode` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `tierId` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `updatedAt` on the `users` table. All the data in the column will be lost.
  - You are about to alter the column `role` on the `users` table. The data in that column could be lost. The data in that column will be cast from `Enum(EnumId(1))` to `Enum(EnumId(0))`.
  - The values [SUSPENDED] on the enum `users_status` will be removed. If these variants are still used in the database, this will fail.
  - You are about to drop the `tiers` table. If the table is not empty, all the data it contains will be lost.
  - A unique constraint covering the columns `[nama]` on the table `unit_categories` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[kode]` on the table `units` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[member_code]` on the table `users` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `nama` to the `unit_categories` table without a default value. This is not possible if the table is not empty.
  - Added the required column `tarif_per_jam` to the `unit_categories` table without a default value. This is not possible if the table is not empty.
  - Added the required column `updated_at` to the `unit_categories` table without a default value. This is not possible if the table is not empty.
  - Added the required column `category_id` to the `units` table without a default value. This is not possible if the table is not empty.
  - Added the required column `kode` to the `units` table without a default value. This is not possible if the table is not empty.
  - Added the required column `updated_at` to the `units` table without a default value. This is not possible if the table is not empty.
  - Added the required column `updated_at` to the `users` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE `units` DROP FOREIGN KEY `units_categoryId_fkey`;

-- DropForeignKey
ALTER TABLE `users` DROP FOREIGN KEY `users_tierId_fkey`;

-- DropIndex
DROP INDEX `unit_categories_name_key` ON `unit_categories`;

-- DropIndex
DROP INDEX `units_categoryId_fkey` ON `units`;

-- DropIndex
DROP INDEX `units_code_key` ON `units`;

-- DropIndex
DROP INDEX `users_memberCode_key` ON `users`;

-- DropIndex
DROP INDEX `users_tierId_fkey` ON `users`;

-- AlterTable
ALTER TABLE `unit_categories` DROP COLUMN `hourlyRate`,
    DROP COLUMN `name`,
    ADD COLUMN `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    ADD COLUMN `nama` VARCHAR(191) NOT NULL,
    ADD COLUMN `tarif_per_jam` INTEGER NOT NULL,
    ADD COLUMN `updated_at` DATETIME(3) NOT NULL;

-- AlterTable
ALTER TABLE `units` DROP COLUMN `categoryId`,
    DROP COLUMN `code`,
    DROP COLUMN `createdAt`,
    DROP COLUMN `locationTags`,
    DROP COLUMN `ratingAvg`,
    DROP COLUMN `ratingCount`,
    DROP COLUMN `updatedAt`,
    ADD COLUMN `category_id` INTEGER NOT NULL,
    ADD COLUMN `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    ADD COLUMN `kode` VARCHAR(191) NOT NULL,
    ADD COLUMN `location_tags` JSON NULL,
    ADD COLUMN `rating_avg` DOUBLE NOT NULL DEFAULT 0,
    ADD COLUMN `rating_count` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `updated_at` DATETIME(3) NOT NULL,
    MODIFY `status` ENUM('AVAILABLE', 'RESERVED', 'OCCUPIED', 'PAUSED', 'MAINTENANCE') NOT NULL DEFAULT 'AVAILABLE';

-- AlterTable
ALTER TABLE `users` DROP COLUMN `createdAt`,
    DROP COLUMN `memberCode`,
    DROP COLUMN `tierId`,
    DROP COLUMN `updatedAt`,
    ADD COLUMN `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    ADD COLUMN `member_code` VARCHAR(191) NULL,
    ADD COLUMN `updated_at` DATETIME(3) NOT NULL,
    MODIFY `role` ENUM('ADMIN', 'PEGAWAI', 'PELANGGAN') NOT NULL DEFAULT 'PELANGGAN',
    MODIFY `status` ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE';

-- DropTable
DROP TABLE `tiers`;

-- CreateTable
CREATE TABLE `rental_sessions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `unit_id` INTEGER NOT NULL,
    `operator_id` INTEGER NOT NULL,
    `customer_id` INTEGER NULL,
    `nama_pelanggan` VARCHAR(191) NULL,
    `started_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `paused_at` DATETIME(3) NULL,
    `ended_at` DATETIME(3) NULL,
    `total_pause_seconds` INTEGER NOT NULL DEFAULT 0,
    `tarif_snapshot` INTEGER NOT NULL,
    `durasi_detik` INTEGER NOT NULL DEFAULT 0,
    `subtotal` INTEGER NOT NULL DEFAULT 0,
    `total` INTEGER NOT NULL DEFAULT 0,
    `payment_status` ENUM('PENDING', 'PAID', 'EXPIRED', 'FAILED') NOT NULL DEFAULT 'PENDING',
    `status` ENUM('RUNNING', 'PAUSED', 'COMPLETED', 'CORRECTED') NOT NULL DEFAULT 'RUNNING',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `reservations` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `unit_id` INTEGER NOT NULL,
    `member_id` INTEGER NOT NULL,
    `reserved_for` DATETIME(3) NOT NULL,
    `hold_until` DATETIME(3) NOT NULL,
    `status` ENUM('ACTIVE', 'COMPLETED', 'CANCELLED', 'EXPIRED') NOT NULL DEFAULT 'ACTIVE',
    `session_id` INTEGER NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `reservations_session_id_key`(`session_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `unit_reviews` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `session_id` INTEGER NOT NULL,
    `unit_id` INTEGER NOT NULL,
    `member_id` INTEGER NOT NULL,
    `rating` INTEGER NOT NULL,
    `tags` JSON NULL,
    `comment` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `unit_reviews_session_id_key`(`session_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `products` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `nama` VARCHAR(191) NOT NULL,
    `kategori` VARCHAR(191) NOT NULL,
    `harga` INTEGER NOT NULL,
    `stok` INTEGER NOT NULL DEFAULT 0,
    `foto` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `food_orders` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `session_id` INTEGER NULL,
    `customer_id` INTEGER NULL,
    `staff_id` INTEGER NULL,
    `unit_kode` VARCHAR(191) NULL,
    `total` INTEGER NOT NULL,
    `payment_status` ENUM('PENDING', 'PAID', 'EXPIRED', 'FAILED') NOT NULL DEFAULT 'PENDING',
    `status` ENUM('PENDING_PAYMENT', 'QUEUED', 'PREPARING', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'PENDING_PAYMENT',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `food_order_items` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `food_order_id` INTEGER NOT NULL,
    `product_id` INTEGER NOT NULL,
    `qty` INTEGER NOT NULL,
    `harga_satuan` INTEGER NOT NULL,
    `subtotal` INTEGER NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payments` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `payable_type` ENUM('SESSION', 'FOOD_ORDER') NOT NULL,
    `payable_id` INTEGER NOT NULL,
    `metode` ENUM('CASH', 'GATEWAY') NOT NULL,
    `jumlah` INTEGER NOT NULL,
    `gateway_ref` VARCHAR(191) NULL,
    `status` ENUM('PENDING', 'PAID', 'EXPIRED', 'FAILED') NOT NULL DEFAULT 'PENDING',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `payments_gateway_ref_key`(`gateway_ref`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `shifts` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `staff_id` INTEGER NOT NULL,
    `opened_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `closed_at` DATETIME(3) NULL,
    `kas_awal` INTEGER NOT NULL,
    `kas_akhir` INTEGER NULL,
    `selisih` INTEGER NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `unit_categories_nama_key` ON `unit_categories`(`nama`);

-- CreateIndex
CREATE UNIQUE INDEX `units_kode_key` ON `units`(`kode`);

-- CreateIndex
CREATE UNIQUE INDEX `users_member_code_key` ON `users`(`member_code`);

-- AddForeignKey
ALTER TABLE `units` ADD CONSTRAINT `units_category_id_fkey` FOREIGN KEY (`category_id`) REFERENCES `unit_categories`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `rental_sessions` ADD CONSTRAINT `rental_sessions_unit_id_fkey` FOREIGN KEY (`unit_id`) REFERENCES `units`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `rental_sessions` ADD CONSTRAINT `rental_sessions_operator_id_fkey` FOREIGN KEY (`operator_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `rental_sessions` ADD CONSTRAINT `rental_sessions_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reservations` ADD CONSTRAINT `reservations_unit_id_fkey` FOREIGN KEY (`unit_id`) REFERENCES `units`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reservations` ADD CONSTRAINT `reservations_member_id_fkey` FOREIGN KEY (`member_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reservations` ADD CONSTRAINT `reservations_session_id_fkey` FOREIGN KEY (`session_id`) REFERENCES `rental_sessions`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `unit_reviews` ADD CONSTRAINT `unit_reviews_session_id_fkey` FOREIGN KEY (`session_id`) REFERENCES `rental_sessions`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `unit_reviews` ADD CONSTRAINT `unit_reviews_unit_id_fkey` FOREIGN KEY (`unit_id`) REFERENCES `units`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `unit_reviews` ADD CONSTRAINT `unit_reviews_member_id_fkey` FOREIGN KEY (`member_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `food_orders` ADD CONSTRAINT `food_orders_session_id_fkey` FOREIGN KEY (`session_id`) REFERENCES `rental_sessions`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `food_orders` ADD CONSTRAINT `food_orders_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `food_orders` ADD CONSTRAINT `food_orders_staff_id_fkey` FOREIGN KEY (`staff_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `food_order_items` ADD CONSTRAINT `food_order_items_food_order_id_fkey` FOREIGN KEY (`food_order_id`) REFERENCES `food_orders`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `food_order_items` ADD CONSTRAINT `food_order_items_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `shifts` ADD CONSTRAINT `shifts_staff_id_fkey` FOREIGN KEY (`staff_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
