-- AlterTable
-- Existing bookmarks keep a null date: their last move is unknown.
ALTER TABLE "LessonBookmark" ADD COLUMN "updatedAt" DATETIME;
