-- CreateIndex
CREATE UNIQUE INDEX "PromptVersion_promptName_versionLabel_key" ON "PromptVersion"("promptName", "versionLabel");
