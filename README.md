# Aquaria

Aquaria is a 2D browser adventure with procedurally generated terrain, solo exploration, and online co-op.

**[Play Aquaria](https://aquaria.johnvitor.com/)**

![Aquaria gameplay showing the player beside a tropical lagoon at sunset](docs/images/aquaria-gameplay.jpg)

Solo progress is saved in the browser. In online rooms, PostgreSQL stores confirmed terrain edits by revision, while Supabase Realtime shares temporary player positions and signals when terrain updates are ready to load.

[Browser save migration](src/save.js) · [Room sync client](src/multiplayer/client.js) · [Multiplayer database migrations](supabase/migrations/)

The [world tests](tests/world.test.js) cover compatibility across old saves, including reloading saves from older formats.

## Local development

Run `npm ci`, then `npm run dev` and open `http://localhost:4173`. The root URL opens the start screen or resumes the current tab’s active world. Open `/dev` for the developer toolbar and its separate sandbox save.

Run `npm test` for the simulation and save compatibility checks and `npm run build` to create the Vercel output.

The pause menu displays the package release version with the Git commit count and abbreviated commit SHA (for example, `v0.1.0 · Build 462 · 87c67c06`). Each commit automatically advances the build number the next time it is built. Shallow Vercel builds resolve the count from GitHub for the deployed commit, falling back to the commit SHA if the full history is unavailable.

- `src/gameplay/` owns simulation, player movement and gameplay rules. `src/input.js`, `src/ui.js` and `src/render.js` handle browser input and presentation.
- `src/content.js` defines stable content IDs and recipes. `src/world/` generates the base world, and `src/world.js` loads terrain chunks and tracks sparse changes.
- `src/save.js` migrates older browser saves and stores tile edits by world coordinates with a generator version. Solo terrain and personal inventory, harvested resources and equipment are browser saves.
- Online rooms share terrain through versioned Supabase migrations. PostgreSQL stores accepted tile edits with revisions. Realtime carries temporary positions and prompts clients to refresh confirmed edits. A link grants entry to its co-op room.

For multiplayer in a local or preview build, set `AQUARIA_SUPABASE_URL` and `AQUARIA_SUPABASE_PUBLISHABLE_KEY` to a test Supabase instance with the migrations in `supabase/migrations/` applied. Builds without those variables can play solo.

## Manual production deploys

In the Aquaria Vercel project, create a Deploy Hook for `main` under **Settings → Git** and save the URL as the sensitive Production variable `AQUARIA_DEPLOY_HOOK_URL`. Deploy `main` manually once to activate the environment variable.

On the production site, open `/dev` and click **Deploy** to queue a Vercel release of the latest `main`. Git auto-deploy stays disabled.

## Bug report email

Configure `RESEND_API_KEY` (server-only, sending access) and `AQUARIA_REPORT_FROM` (a verified Resend sender, e.g. `Aquaria <reports@johnvitor.com>`) in the Aquaria Vercel project. The endpoint sends reports and JPEG attachments only to `aquaria@johnvitor.com`. No secrets are included in the client build. Local static dev servers require a mocked endpoint or Vercel runtime for delivery.
