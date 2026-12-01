-- AlterTable
ALTER TABLE `files` ADD COLUMN `starred_at` DATETIME(3) NULL,
    ADD COLUMN `archived_at` DATETIME(3) NULL;

-- CreateIndex
CREATE INDEX `files_user_id_status_starred_at_idx` ON `files`(`user_id`, `status`, `starred_at`);

-- CreateIndex
CREATE INDEX `files_user_id_status_archived_at_idx` ON `files`(`user_id`, `status`, `archived_at`);
