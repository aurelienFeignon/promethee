-- CreateTable
CREATE TABLE "PracticalReview" (
    "learnerId" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "reviewerId" TEXT NOT NULL,
    "reviewedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY ("learnerId", "lessonId"),
    CONSTRAINT "PracticalReview_learnerId_fkey" FOREIGN KEY ("learnerId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PracticalReview_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PracticalReview_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "PracticalReview_lessonId_idx" ON "PracticalReview"("lessonId");

-- CreateIndex
CREATE INDEX "PracticalReview_reviewerId_idx" ON "PracticalReview"("reviewerId");

