# Website Redesign Review Sidecar

Local-first internal tool to compare original vs redesigned sites, score redesigns against a rubric, track issues, and generate constrained revision prompts for Lovable.

## Requirements

- Node.js 20+
- npm

## Setup

1. Copy [`.env.example`](.env.example) to `.env` and set `OPENAI_API_KEY` (required for evaluation).

2. Install dependencies, apply migrations, and seed:

   ```bash
   npm install
   npx prisma migrate deploy
   npm run db:seed
   ```

   Seeding is **idempotent**: it deduplicates any old duplicate `PromptVersion` rows (same `promptName` + `versionLabel`), then ensures the three `v0-placeholder` prompts exist with a single active row per name. The database enforces uniqueness on `(promptName, versionLabel)`.

   If you ever have duplicates before migrating, run `npm run db:dedupe-prompts` (or `npm run db:seed`) before applying the unique index.

3. Install Playwright browser binaries (for screenshots):

   ```bash
   npm run playwright:install
   ```

4. Start the dev server (binds to localhost):

   ```bash
   npm run dev
   ```

Open [http://localhost:3000](http://localhost:3000).

After a run completes, use **Export JSON** on the run page or `GET /api/runs/<runId>/export` for a full JSON bundle (project, scorecard, issues, revision prompts, evaluation artifact).

## Security

This app is intended to run **locally**. Do not expose it to the public internet without authentication. API keys stay server-side only.

## Data

- SQLite database: `prisma/dev.db` (path from `DATABASE_URL`)
- Run artifacts (screenshots, HTML, JSON): under `storage/projects/<projectId>/<runId>/`

## Screenshots

Capture waits for `load` and (best-effort) `networkidle`, scrolls the page to trigger lazy-loaded sections, then waits before a full-page PNG. If previews still look clipped or empty, increase **`SCREENSHOT_SETTLE_MS`** in `.env` (milliseconds, default `1200`).
