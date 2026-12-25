-- Keyring of the provider keys (ADR 0006, T2). Additive: a new table, no
-- existing row changes. Each key belongs to an adult and is deleted with
-- its account.

-- CreateTable
CREATE TABLE "ProviderCredential" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ownerId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "ciphertext" BLOB NOT NULL,
    "iv" BLOB NOT NULL,
    "tag" BLOB NOT NULL,
    "createdAt" DATETIME NOT NULL,
    "verifiedAt" DATETIME NOT NULL,
    CONSTRAINT "ProviderCredential_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "ProviderCredential_ownerId_createdAt_idx" ON "ProviderCredential"("ownerId", "createdAt");
