-- CreateTable
CREATE TABLE `quest_claims` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `memberId` INTEGER NOT NULL,
    `cashierId` INTEGER NOT NULL,
    `questId` VARCHAR(191) NOT NULL,
    `rewardCode` VARCHAR(191) NOT NULL,
    `rewardName` VARCHAR(191) NOT NULL,
    `seasonPeriod` VARCHAR(191) NULL,
    `claimedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `quest_claims_rewardCode_key`(`rewardCode`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `quest_claims` ADD CONSTRAINT `quest_claims_memberId_fkey` FOREIGN KEY (`memberId`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `quest_claims` ADD CONSTRAINT `quest_claims_cashierId_fkey` FOREIGN KEY (`cashierId`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
