-- Plans of the assistant (ADR 0006, T6): the steps of a task (description,
-- phase, position, lesson to learn first and mode computed by the API),
-- and the proposals waiting for a decision. Additive: the new columns are
-- nullable, or WITH_ADULT by default, the safe mode, for the tasks
-- written before.
ALTER TABLE "ProjectTask" ADD COLUMN "description" TEXT;
ALTER TABLE "ProjectTask" ADD COLUMN "phase" TEXT;
ALTER TABLE "ProjectTask" ADD COLUMN "position" INTEGER;
ALTER TABLE "ProjectTask" ADD COLUMN "lessonId" TEXT;
ALTER TABLE "ProjectTask" ADD COLUMN "mode" TEXT NOT NULL DEFAULT 'WITH_ADULT';
ALTER TABLE "ProjectTask" ADD COLUMN "hazard" TEXT;

-- CreateTable
CREATE TABLE "AgentProposal" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "conversationId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "boardVersion" TEXT NOT NULL,
    "steps" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL,
    "decidedAt" DATETIME,
    "decidedById" TEXT,
    "confirmedById" TEXT,
    CONSTRAINT "AgentProposal_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AgentProposal_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "AgentProposal_projectId_status_createdAt_idx" ON "AgentProposal"("projectId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "AgentProposal_authorId_idx" ON "AgentProposal"("authorId");

-- CreateIndex
CREATE INDEX "AgentProposal_createdAt_idx" ON "AgentProposal"("createdAt");
