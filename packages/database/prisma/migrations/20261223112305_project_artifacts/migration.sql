-- CreateTable
CREATE TABLE "ProjectArtifact" (
    "projectId" TEXT NOT NULL,
    "artifactId" TEXT NOT NULL,
    "attachedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "attachedById" TEXT NOT NULL,

    PRIMARY KEY ("projectId", "artifactId"),
    CONSTRAINT "ProjectArtifact_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ProjectArtifact_artifactId_fkey" FOREIGN KEY ("artifactId") REFERENCES "Artifact" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ProjectArtifact_attachedById_fkey" FOREIGN KEY ("attachedById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "ProjectArtifact_artifactId_idx" ON "ProjectArtifact"("artifactId");

-- CreateIndex
CREATE INDEX "ProjectArtifact_attachedById_idx" ON "ProjectArtifact"("attachedById");
