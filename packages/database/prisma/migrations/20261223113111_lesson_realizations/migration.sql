-- CreateTable
CREATE TABLE "LessonRealization" (
    "userId" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "artifactId" TEXT NOT NULL,
    "attachedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY ("userId", "lessonId"),
    CONSTRAINT "LessonRealization_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "LessonRealization_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "LessonRealization_artifactId_fkey" FOREIGN KEY ("artifactId") REFERENCES "Artifact" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "LessonRealization_lessonId_idx" ON "LessonRealization"("lessonId");

-- CreateIndex
CREATE INDEX "LessonRealization_artifactId_idx" ON "LessonRealization"("artifactId");
