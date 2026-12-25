-- The assistant opened to the child (ADR 0006, T5): the parent code of an
-- adult, the parent's consent to the notice of `ai.chat`, and the session
-- of a child's conversation. Additive: every column is nullable.
ALTER TABLE "User" ADD COLUMN "parentCodeHash" TEXT;
ALTER TABLE "User" ADD COLUMN "parentCodeSetAt" DATETIME;
ALTER TABLE "PrivilegeGrant" ADD COLUMN "consentAt" DATETIME;
ALTER TABLE "AgentConversation" ADD COLUMN "sessionHash" TEXT;
ALTER TABLE "AgentConversation" ADD COLUMN "adultConfirmedById" TEXT;
