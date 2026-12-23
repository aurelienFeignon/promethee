-- AlterTable
ALTER TABLE "LessonBookmark" ADD COLUMN "furthestStep" INTEGER NOT NULL DEFAULT 0;

-- An existing bookmark is the furthest step known for its learner.
UPDATE "LessonBookmark" SET "furthestStep" = "step";
