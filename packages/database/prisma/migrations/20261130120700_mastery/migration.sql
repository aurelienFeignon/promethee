-- Add optional mastery evidence without rebuilding the autonomy reviews.
ALTER TABLE "PracticalReview" ADD COLUMN "masteredAt" DATETIME;
ALTER TABLE "PracticalReview" ADD COLUMN "masteredById" TEXT
  REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "PracticalReview_masteredById_idx" ON "PracticalReview"("masteredById");
