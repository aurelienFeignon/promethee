-- Parent and child accounts, guardian links and privileges (ADR 0003,
-- amendment of 25/12/2026). Extend, copy, switch: the former role stays in
-- "legacyRole" until the contraction, which needs an authorization.
--
-- On an existing base:
-- - the first ADMIN created (lowest rowid: the User table was never
--   rebuilt) becomes the operator, and every ADMIN an approved parent;
-- - a LEARNER of age (18 or more by its birth month) becomes an approved
--   parent too;
-- - every other LEARNER becomes a child, linked to the operator by an
--   ACTIVE link, with every workshop privilege in AUTONOMOUS mode: the
--   rights it had, so nothing closes. Its email and device keys stay.
-- Every account joins the single household of the instance.

-- AlterTable: columns added in place, so the rowid order is kept.
ALTER TABLE "User" ADD COLUMN "legacyRole" TEXT;
ALTER TABLE "User" ADD COLUMN "status" TEXT NOT NULL DEFAULT 'PENDING_APPROVAL';
ALTER TABLE "User" ADD COLUMN "isOperator" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "User" ADD COLUMN "householdId" TEXT;
ALTER TABLE "User" ADD COLUMN "createdAt" DATETIME;

-- CreateIndex
CREATE INDEX "User_status_createdAt_idx" ON "User"("status", "createdAt");

-- CreateTable
CREATE TABLE "GuardianLink" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "childId" TEXT NOT NULL,
    "guardianId" TEXT,
    "invitedById" TEXT,
    "status" TEXT NOT NULL,
    "inviteHash" TEXT,
    "inviteExpiresAt" DATETIME,
    "failedAttempts" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "activatedAt" DATETIME,
    "revokedAt" DATETIME,
    CONSTRAINT "GuardianLink_childId_fkey" FOREIGN KEY ("childId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "GuardianLink_guardianId_fkey" FOREIGN KEY ("guardianId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "GuardianLink_invitedById_fkey" FOREIGN KEY ("invitedById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PrivilegeGrant" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "childId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "config" JSONB,
    "childAssentAt" DATETIME,
    "noticeVersion" TEXT,
    "grantedById" TEXT,
    "grantedAt" DATETIME NOT NULL,
    "revokedAt" DATETIME,
    "revokedById" TEXT,
    CONSTRAINT "PrivilegeGrant_childId_fkey" FOREIGN KEY ("childId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PrivilegeGrant_grantedById_fkey" FOREIGN KEY ("grantedById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "PrivilegeGrant_revokedById_fkey" FOREIGN KEY ("revokedById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PrivilegeEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "childId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "mode" TEXT,
    "actorId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PrivilegeEvent_childId_fkey" FOREIGN KEY ("childId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PrivilegeEvent_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "GuardianLink_inviteHash_key" ON "GuardianLink"("inviteHash");
CREATE INDEX "GuardianLink_guardianId_idx" ON "GuardianLink"("guardianId");
CREATE INDEX "GuardianLink_invitedById_idx" ON "GuardianLink"("invitedById");
CREATE INDEX "GuardianLink_status_inviteExpiresAt_idx" ON "GuardianLink"("status", "inviteExpiresAt");
CREATE UNIQUE INDEX "GuardianLink_childId_guardianId_key" ON "GuardianLink"("childId", "guardianId");
CREATE INDEX "PrivilegeGrant_grantedById_idx" ON "PrivilegeGrant"("grantedById");
CREATE INDEX "PrivilegeGrant_revokedById_idx" ON "PrivilegeGrant"("revokedById");
CREATE UNIQUE INDEX "PrivilegeGrant_childId_code_key" ON "PrivilegeGrant"("childId", "code");
CREATE INDEX "PrivilegeEvent_childId_createdAt_id_idx" ON "PrivilegeEvent"("childId", "createdAt", "id");
CREATE INDEX "PrivilegeEvent_actorId_idx" ON "PrivilegeEvent"("actorId");
CREATE INDEX "PrivilegeEvent_createdAt_idx" ON "PrivilegeEvent"("createdAt");

-- Copy. Every identifier is a random version 4 UUID, written out in each
-- statement: SQLite evaluates it again for every row only there.
CREATE TEMP TABLE "_household" AS SELECT
    lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' ||
    substr(lower(hex(randomblob(2))), 2) || '-' ||
    substr('89ab', 1 + (abs(random()) % 4), 1) ||
    substr(lower(hex(randomblob(2))), 2) || '-' ||
    lower(hex(randomblob(6))) AS "id";
CREATE TEMP TABLE "_now" AS SELECT strftime('%Y-%m-%dT%H:%M:%fZ', 'now') AS "at";

UPDATE "User" SET "legacyRole" = "role";

UPDATE "User" SET "isOperator" = true
WHERE "rowid" = (SELECT min("rowid") FROM "User" WHERE "role" = 'ADMIN');

-- Of age: 18 whole years since the first day of the birth month, in UTC.
UPDATE "User"
SET "role" = 'PARENT', "status" = 'ACTIVE',
    "householdId" = (SELECT "id" FROM "_household")
WHERE "role" = 'ADMIN'
   OR ("role" = 'LEARNER' AND "birthYear" IS NOT NULL AND "birthMonth" IS NOT NULL
       AND CAST(strftime('%Y', 'now') AS INTEGER) - "birthYear"
           - (CASE WHEN CAST(strftime('%m', 'now') AS INTEGER) < "birthMonth" THEN 1 ELSE 0 END) >= 18);

UPDATE "User"
SET "role" = 'CHILD', "status" = 'ACTIVE',
    "householdId" = (SELECT "id" FROM "_household")
WHERE "role" = 'LEARNER';

INSERT INTO "GuardianLink" ("id", "childId", "guardianId", "status", "createdAt", "activatedAt")
SELECT
       lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' ||
       substr(lower(hex(randomblob(2))), 2) || '-' ||
       substr('89ab', 1 + (abs(random()) % 4), 1) ||
       substr(lower(hex(randomblob(2))), 2) || '-' ||
       lower(hex(randomblob(6))), "child"."id", "operator"."id", 'ACTIVE',
       (SELECT "at" FROM "_now"), (SELECT "at" FROM "_now")
FROM "User" AS "child", "User" AS "operator"
WHERE "child"."role" = 'CHILD' AND "operator"."isOperator" = true;

-- The workshop codes of the contracts (workshopPrivilegeCodes).
CREATE TEMP TABLE "_code" ("code" TEXT NOT NULL);
INSERT INTO "_code" ("code") VALUES
    ('courses.read'), ('progress.write'),
    ('projects.read'), ('projects.write'), ('projects.tasks.write'),
    ('inventory.read'), ('inventory.write'),
    ('materials.write'), ('materials.consume'),
    ('library.read'), ('library.upload'),
    ('skills.read'), ('profile.photo');

INSERT INTO "PrivilegeGrant" ("id", "childId", "code", "mode", "grantedById", "grantedAt")
SELECT
       lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' ||
       substr(lower(hex(randomblob(2))), 2) || '-' ||
       substr('89ab', 1 + (abs(random()) % 4), 1) ||
       substr(lower(hex(randomblob(2))), 2) || '-' ||
       lower(hex(randomblob(6))), "child"."id", "_code"."code", 'AUTONOMOUS',
       (SELECT "id" FROM "User" WHERE "isOperator" = true), (SELECT "at" FROM "_now")
FROM "User" AS "child", "_code"
WHERE "child"."role" = 'CHILD';

INSERT INTO "PrivilegeEvent" ("id", "childId", "code", "type", "mode", "actorId", "createdAt")
SELECT
       lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' ||
       substr(lower(hex(randomblob(2))), 2) || '-' ||
       substr('89ab', 1 + (abs(random()) % 4), 1) ||
       substr(lower(hex(randomblob(2))), 2) || '-' ||
       lower(hex(randomblob(6))), "childId", "code", 'GRANTED', 'AUTONOMOUS',
       "grantedById", "grantedAt"
FROM "PrivilegeGrant";

DROP TABLE "_code";
DROP TABLE "_now";
DROP TABLE "_household";
