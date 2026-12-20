-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "alifSyncError" TEXT,
ADD COLUMN     "alifSyncStatus" TEXT NOT NULL DEFAULT 'PENDING';
