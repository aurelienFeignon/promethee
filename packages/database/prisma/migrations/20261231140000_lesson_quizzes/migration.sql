-- Quizzes of the lessons that open a tool (ADR 0006, « Précisions des
-- quiz »): additive, two new tables only. The exercise of FreeCAD and its
-- results are untouched.

-- CreateTable
CREATE TABLE "LessonQuiz" (
    "lessonId" TEXT NOT NULL PRIMARY KEY,
    "source" JSONB NOT NULL,
    CONSTRAINT "LessonQuiz_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "QuizResult" (
    "userId" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "lastAnswers" JSONB NOT NULL,
    "passedAt" DATETIME,
    "answeredAt" DATETIME NOT NULL,

    PRIMARY KEY ("userId", "lessonId"),
    CONSTRAINT "QuizResult_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "QuizResult_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "LessonQuiz" ("lessonId") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "QuizResult_lessonId_idx" ON "QuizResult"("lessonId");
