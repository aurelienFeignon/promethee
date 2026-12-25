-- Tools of the assistant (ADR 0006, T4): each message keeps the calls of
-- its turn without their results, the usage journal their count. Additive.
ALTER TABLE "AgentMessage" ADD COLUMN "toolCalls" TEXT NOT NULL DEFAULT '[]';
ALTER TABLE "AgentUsage" ADD COLUMN "toolCalls" INTEGER NOT NULL DEFAULT 0;
