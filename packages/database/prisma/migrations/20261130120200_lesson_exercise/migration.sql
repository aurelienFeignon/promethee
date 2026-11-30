-- CreateTable
CREATE TABLE "LessonExercise" (
    "lessonId" TEXT NOT NULL PRIMARY KEY,
    "source" JSONB NOT NULL,
    CONSTRAINT "LessonExercise_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ExerciseResult" (
    "userId" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "selected" TEXT NOT NULL,
    "answeredAt" DATETIME NOT NULL,

    PRIMARY KEY ("userId", "lessonId"),
    CONSTRAINT "ExerciseResult_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ExerciseResult_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "LessonExercise" ("lessonId") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "ExerciseResult_lessonId_idx" ON "ExerciseResult"("lessonId");

