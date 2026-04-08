-- CreateTable
CREATE TABLE "Project" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "businessName" TEXT NOT NULL,
    "originalUrl" TEXT NOT NULL,
    "industry" TEXT,
    "location" TEXT,
    "packageTier" TEXT,
    "notes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "defaultMasterPromptVersionId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Project_defaultMasterPromptVersionId_fkey" FOREIGN KEY ("defaultMasterPromptVersionId") REFERENCES "PromptVersion" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Run" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "runNumber" INTEGER NOT NULL,
    "masterPromptVersionId" TEXT,
    "candidateUrl" TEXT NOT NULL,
    "decision" TEXT,
    "prospectSafe" BOOLEAN,
    "overallScore" REAL,
    "pipelineStatus" TEXT NOT NULL DEFAULT 'pending',
    "errorMessage" TEXT,
    "reconciliationJson" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Run_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Run_masterPromptVersionId_fkey" FOREIGN KEY ("masterPromptVersionId") REFERENCES "PromptVersion" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Artifact" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "runId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "metadataJson" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Artifact_runId_fkey" FOREIGN KEY ("runId") REFERENCES "Run" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Scorecard" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "runId" TEXT NOT NULL,
    "brandCloseness" INTEGER NOT NULL,
    "visualUplift" INTEGER NOT NULL,
    "mobileUsability" INTEGER NOT NULL,
    "informationHierarchy" INTEGER NOT NULL,
    "ctaClarity" INTEGER NOT NULL,
    "trustCredibility" INTEGER NOT NULL,
    "contentPlausibility" INTEGER NOT NULL,
    "localServiceRelevance" INTEGER NOT NULL,
    "sectionConsistency" INTEGER NOT NULL,
    "overDesignRisk" INTEGER NOT NULL,
    "prospectSendReadiness" INTEGER NOT NULL,
    "overallScore" REAL NOT NULL,
    "weightsJson" TEXT,
    CONSTRAINT "Scorecard_runId_fkey" FOREIGN KEY ("runId") REFERENCES "Run" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Issue" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "runId" TEXT NOT NULL,
    "issueKey" TEXT NOT NULL,
    "pageName" TEXT NOT NULL,
    "sectionName" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "problem" TEXT NOT NULL,
    "evidence" TEXT NOT NULL,
    "fixInstruction" TEXT NOT NULL,
    "changeClass" TEXT,
    "doNotChangeJson" TEXT NOT NULL,
    "resolvedInRunId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Issue_runId_fkey" FOREIGN KEY ("runId") REFERENCES "Run" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RevisionPrompt" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "runId" TEXT NOT NULL,
    "promptText" TEXT NOT NULL,
    "promptType" TEXT NOT NULL,
    "usedInLovable" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "RevisionPrompt_runId_fkey" FOREIGN KEY ("runId") REFERENCES "Run" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PromptVersion" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "promptName" TEXT NOT NULL,
    "versionLabel" TEXT NOT NULL,
    "promptText" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "PromptInsight" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "promptVersionId" TEXT NOT NULL,
    "issueCategory" TEXT NOT NULL,
    "frequency" INTEGER NOT NULL,
    "confidence" REAL NOT NULL,
    "suggestedChange" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'new',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PromptInsight_promptVersionId_fkey" FOREIGN KEY ("promptVersionId") REFERENCES "PromptVersion" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "Run_projectId_idx" ON "Run"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "Run_projectId_runNumber_key" ON "Run"("projectId", "runNumber");

-- CreateIndex
CREATE INDEX "Artifact_runId_type_idx" ON "Artifact"("runId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "Scorecard_runId_key" ON "Scorecard"("runId");

-- CreateIndex
CREATE INDEX "Issue_runId_severity_idx" ON "Issue"("runId", "severity");

-- CreateIndex
CREATE INDEX "Issue_issueKey_idx" ON "Issue"("issueKey");

-- CreateIndex
CREATE INDEX "PromptVersion_promptName_active_idx" ON "PromptVersion"("promptName", "active");
