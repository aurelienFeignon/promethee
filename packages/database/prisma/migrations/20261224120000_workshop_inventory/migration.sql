-- Shared stock of the household workshop and the journal of its adjustments.
-- The CHECK constraints repeat the API rules (not modelled by Prisma) so that
-- no write path can store a negative stock or an empty adjustment.

-- CreateTable
CREATE TABLE "InventoryItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 0 CHECK ("quantity" >= 0),
    "lowStockThreshold" INTEGER CHECK ("lowStockThreshold" >= 0),
    "location" TEXT,
    "note" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "InventoryAdjustment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "itemId" TEXT NOT NULL,
    "itemVersion" INTEGER NOT NULL,
    "delta" INTEGER NOT NULL CHECK ("delta" <> 0),
    "quantityAfter" INTEGER NOT NULL CHECK ("quantityAfter" >= 0),
    "reason" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "authorId" TEXT,
    CONSTRAINT "InventoryAdjustment_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "InventoryItem" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "InventoryAdjustment_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "InventoryItem_name_id_idx" ON "InventoryItem"("name", "id");

-- CreateIndex
CREATE INDEX "InventoryItem_category_name_id_idx" ON "InventoryItem"("category", "name", "id");

-- CreateIndex
CREATE INDEX "InventoryAdjustment_authorId_idx" ON "InventoryAdjustment"("authorId");

-- CreateIndex
CREATE UNIQUE INDEX "InventoryAdjustment_itemId_itemVersion_key" ON "InventoryAdjustment"("itemId", "itemVersion");
