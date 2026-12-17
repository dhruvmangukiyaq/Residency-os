-- AlterTable
ALTER TABLE "Building" ADD COLUMN     "posX" DOUBLE PRECISION,
ADD COLUMN     "posZ" DOUBLE PRECISION,
ADD COLUMN     "rotation" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- AlterTable
-- keep existing buyer data: rename instead of drop
ALTER TABLE "Flat" RENAME COLUMN "buyerName" TO "ownerName";
ALTER TABLE "Flat" RENAME COLUMN "buyerPhone" TO "ownerPhone";
ALTER TABLE "Flat" ADD COLUMN     "amountPaid" DECIMAL(14,2),
ADD COLUMN     "bookingDate" DATE,
ADD COLUMN     "notes" TEXT,
ADD COLUMN     "ownerAddress" TEXT,
ADD COLUMN     "ownerAltPhone" TEXT,
ADD COLUMN     "ownerEmail" TEXT;

-- AlterTable
ALTER TABLE "Project" ADD COLUMN     "planWidth" DOUBLE PRECISION;

-- CreateTable
CREATE TABLE "SitePlan" (
    "projectId" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "pxWidth" INTEGER NOT NULL,
    "pxHeight" INTEGER NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SitePlan_pkey" PRIMARY KEY ("projectId")
);

-- AddForeignKey
ALTER TABLE "SitePlan" ADD CONSTRAINT "SitePlan_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

