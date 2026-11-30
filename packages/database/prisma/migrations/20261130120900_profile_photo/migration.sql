CREATE TABLE "ProfilePhoto" (
    "userId" TEXT NOT NULL PRIMARY KEY,
    "image" TEXT NOT NULL,
    CONSTRAINT "ProfilePhoto_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
