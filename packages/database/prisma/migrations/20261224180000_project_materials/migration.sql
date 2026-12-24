-- Bill of materials of a project, linked to the shared workshop inventory.
-- The CHECK constraint repeats the API rule (not modelled by Prisma): a line
-- always plans a positive quantity. Deleting a project deletes its lines;
-- an item used by a line cannot be deleted (RESTRICT).

-- CreateTable
CREATE TABLE "ProjectMaterial" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL CHECK ("quantity" > 0),
    "note" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProjectMaterial_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ProjectMaterial_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "InventoryItem" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "ProjectMaterial_itemId_idx" ON "ProjectMaterial"("itemId");

-- CreateIndex
CREATE UNIQUE INDEX "ProjectMaterial_projectId_itemId_key" ON "ProjectMaterial"("projectId", "itemId");
