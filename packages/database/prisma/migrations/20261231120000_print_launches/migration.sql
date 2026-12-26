-- Journal « who started » of a print (ADR 0006, T8): additive, a new
-- table only. Prométhée sends nothing to the printer; the adult says it
-- started the print on the printer's screen.

-- CreateTable
CREATE TABLE "PrintLaunch" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "childId" TEXT NOT NULL,
    "adultId" TEXT,
    "artifactId" TEXT,
    "filename" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL,
    CONSTRAINT "PrintLaunch_childId_fkey" FOREIGN KEY ("childId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PrintLaunch_adultId_fkey" FOREIGN KEY ("adultId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "PrintLaunch_artifactId_fkey" FOREIGN KEY ("artifactId") REFERENCES "Artifact" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "PrintLaunch_childId_createdAt_id_idx" ON "PrintLaunch"("childId", "createdAt", "id");

-- CreateIndex
CREATE INDEX "PrintLaunch_adultId_idx" ON "PrintLaunch"("adultId");

-- CreateIndex
CREATE INDEX "PrintLaunch_artifactId_idx" ON "PrintLaunch"("artifactId");

-- CreateIndex
CREATE INDEX "PrintLaunch_createdAt_idx" ON "PrintLaunch"("createdAt");
