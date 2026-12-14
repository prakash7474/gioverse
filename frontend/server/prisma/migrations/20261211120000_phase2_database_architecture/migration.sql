-- CreateTable
CREATE TABLE "DbRelationship" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "sourceEntityId" TEXT NOT NULL,
    "targetEntityId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "cardinality" TEXT NOT NULL DEFAULT 'one-to-many',
    "sourceOptionality" TEXT NOT NULL DEFAULT 'required',
    "targetOptionality" TEXT NOT NULL DEFAULT 'required',
    "ownership" TEXT NOT NULL DEFAULT '',
    "referentialBehavior" TEXT NOT NULL DEFAULT 'restrict',
    "businessMeaning" TEXT NOT NULL DEFAULT '',
    "description" TEXT NOT NULL DEFAULT '',
    "uncertain" BOOLEAN NOT NULL DEFAULT false,
    "fkColumn" TEXT NOT NULL DEFAULT '',
    "junctionTableName" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'proposed',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DbRelationship_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DbTable" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "entityId" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "columns" TEXT NOT NULL DEFAULT '[]',
    "indexes" TEXT NOT NULL DEFAULT '[]',
    "checks" TEXT NOT NULL DEFAULT '[]',
    "kind" TEXT NOT NULL DEFAULT 'entity',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DbTable_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DbDesignVersion" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "changeDescription" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'draft',
    "snapshot" TEXT NOT NULL DEFAULT '{}',
    "sourceSrsVersion" INTEGER,
    "approvalIssues" TEXT NOT NULL DEFAULT '[]',
    "createdById" TEXT NOT NULL,
    "approvedById" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approvedAt" DATETIME,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DbDesignVersion_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Project" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ownerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "problemStatement" TEXT NOT NULL DEFAULT '',
    "targetAudience" TEXT NOT NULL DEFAULT '',
    "objectives" TEXT NOT NULL DEFAULT '',
    "expectedOutcomes" TEXT NOT NULL DEFAULT '',
    "techPreferences" TEXT NOT NULL DEFAULT '',
    "constraints" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'draft',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "archivedAt" DATETIME,
    "designSuggestion" TEXT NOT NULL DEFAULT '',
    CONSTRAINT "Project_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Project" ("archivedAt", "constraints", "createdAt", "description", "expectedOutcomes", "id", "name", "objectives", "ownerId", "problemStatement", "status", "targetAudience", "techPreferences", "updatedAt") SELECT "archivedAt", "constraints", "createdAt", "description", "expectedOutcomes", "id", "name", "objectives", "ownerId", "problemStatement", "status", "targetAudience", "techPreferences", "updatedAt" FROM "Project";
DROP TABLE "Project";
ALTER TABLE "new_Project" RENAME TO "Project";
CREATE INDEX "Project_ownerId_status_idx" ON "Project"("ownerId", "status");
CREATE INDEX "Project_updatedAt_idx" ON "Project"("updatedAt");
CREATE TABLE "new_DomainEntity" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "attributes" TEXT NOT NULL DEFAULT '[]',
    "relationships" TEXT NOT NULL DEFAULT '[]',
    "ownership" TEXT NOT NULL DEFAULT '',
    "lifecycle" TEXT NOT NULL DEFAULT '',
    "persistence" TEXT NOT NULL DEFAULT 'logical',
    "businessPurpose" TEXT NOT NULL DEFAULT '',
    "entityType" TEXT NOT NULL DEFAULT 'core',
    "sourceRequirementIds" TEXT NOT NULL DEFAULT '[]',
    "diagramX" REAL NOT NULL DEFAULT 0,
    "diagramY" REAL NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DomainEntity_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_DomainEntity" ("attributes", "createdAt", "description", "id", "lifecycle", "name", "ownership", "persistence", "projectId", "relationships", "status", "updatedAt") SELECT "attributes", "createdAt", "description", "id", "lifecycle", "name", "ownership", "persistence", "projectId", "relationships", "status", "updatedAt" FROM "DomainEntity";
DROP TABLE "DomainEntity";
ALTER TABLE "new_DomainEntity" RENAME TO "DomainEntity";
CREATE INDEX "DomainEntity_projectId_idx" ON "DomainEntity"("projectId");
CREATE UNIQUE INDEX "DomainEntity_projectId_name_key" ON "DomainEntity"("projectId", "name");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "DbRelationship_projectId_sourceEntityId_idx" ON "DbRelationship"("projectId", "sourceEntityId");

-- CreateIndex
CREATE INDEX "DbRelationship_projectId_targetEntityId_idx" ON "DbRelationship"("projectId", "targetEntityId");

-- CreateIndex
CREATE INDEX "DbTable_projectId_idx" ON "DbTable"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "DbTable_projectId_name_key" ON "DbTable"("projectId", "name");

-- CreateIndex
CREATE INDEX "DbDesignVersion_projectId_createdAt_idx" ON "DbDesignVersion"("projectId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "DbDesignVersion_projectId_version_key" ON "DbDesignVersion"("projectId", "version");

