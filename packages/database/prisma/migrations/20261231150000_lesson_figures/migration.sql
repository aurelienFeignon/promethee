-- Figures of the lesson steps: additive, one new table only. The steps
-- and the courses already published are untouched.

-- CreateTable
CREATE TABLE "LessonFigure" (
    "lessonId" TEXT NOT NULL,
    "locale" TEXT NOT NULL,
    "step" INTEGER NOT NULL,
    "file" TEXT NOT NULL,
    "alt" TEXT NOT NULL,
    "svg" TEXT NOT NULL,

    PRIMARY KEY ("lessonId", "locale", "step"),
    CONSTRAINT "LessonFigure_lessonId_locale_fkey" FOREIGN KEY ("lessonId", "locale") REFERENCES "LessonTranslation" ("lessonId", "locale") ON DELETE CASCADE ON UPDATE CASCADE
);
