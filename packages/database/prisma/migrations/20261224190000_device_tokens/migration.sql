-- Keys of the mobile devices (ADR 0004). Only the SHA-256 of each key, and
-- of the replacement awaiting its first use after a rotation, is stored.
-- Deleting an account deletes its keys.

-- CreateTable
CREATE TABLE "DeviceToken" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "pendingTokenHash" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" DATETIME,
    CONSTRAINT "DeviceToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "DeviceToken_tokenHash_key" ON "DeviceToken"("tokenHash");

-- CreateIndex
CREATE UNIQUE INDEX "DeviceToken_pendingTokenHash_key" ON "DeviceToken"("pendingTokenHash");

-- CreateIndex
CREATE INDEX "DeviceToken_userId_createdAt_idx" ON "DeviceToken"("userId", "createdAt");
