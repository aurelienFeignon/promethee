-- Verdict of the two blocking checks of T7, kept on the file (ADR 0006,
-- T8): additive, nullable columns only. A file never changes.
-- AlterTable
ALTER TABLE "Artifact" ADD COLUMN "meshCheck" TEXT;
ALTER TABLE "Artifact" ADD COLUMN "meshTriangles" INTEGER;
ALTER TABLE "Artifact" ADD COLUMN "meshCheckReason" TEXT;
ALTER TABLE "Artifact" ADD COLUMN "meshSizeX" REAL;
ALTER TABLE "Artifact" ADD COLUMN "meshSizeY" REAL;
ALTER TABLE "Artifact" ADD COLUMN "meshSizeZ" REAL;
