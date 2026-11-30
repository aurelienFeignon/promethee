-- AlterTable
ALTER TABLE "ExerciseResult" ADD COLUMN "firstCorrectAt" DATETIME;

-- Preserve correct latest answers recorded before first success was tracked.
UPDATE "ExerciseResult"
SET "firstCorrectAt" = "answeredAt"
WHERE EXISTS (
  SELECT 1 FROM "LessonExercise"
  WHERE "LessonExercise"."lessonId" = "ExerciseResult"."lessonId"
    AND json_extract("LessonExercise"."source", '$.correct') = "ExerciseResult"."selected"
);
