# Revive TripWise on a MacBook Air M2

Start with the local version. It needs no cloud account, credit card or API key. The hosted version has two parts. Firebase Hosting serves the files in `dist/`, like the static output directory on Netlify or Vercel. A separate Cloudflare Worker accepts one specific itinerary request. Firebase never runs that server code. Deploying one part leaves the other unchanged.

## 1. Get the reviewed code

Open **Applications → Utilities → Terminal**. Use a new folder if you have an older clone with edits. If you already have the feature worktree, open Terminal there and skip the clone. If Git prompts to install Apple's Command Line Tools, let it finish first.

```bash
cd ~/Desktop
git clone --branch codex/tripwise-revival https://github.com/jayanthwritescode/TripWise.git TripWise-review
cd TripWise-review
git status --short --branch
```

After the pull request is merged, a fresh clone can use `main`. Use the Apple Silicon build of [Node 24 LTS](https://nodejs.org/en/download) or your existing nvm installation. If using nvm, run both lines from the repository in each new terminal as needed.

```bash
nvm install 24
nvm use
```

Check versions and install both locked dependency trees. Use npm throughout. The tested toolchain was Node 24.24.0 and npm 11.21.3. The Worker requires Node 22.19 or later. The older Node 23 installation on the development Mac had an npm 10 dependency resolver error.

```bash
node -v
node -p process.arch
npm -v
npm run setup
```

Expect v24 and arm64. The setup script runs `npm ci` twice, once for the frontend and once for the Worker. It recreates the two node_modules folders. Run from the root so the shared validation contract can resolve its dependency.

## 2. Try all three local paths

**Local guides and samples.** Run the following, then open [localhost:3000](http://localhost:3000).

```bash
npm run fixture
```

This forces the public AI endpoint off even if configured. Pick a sample, move a stop to another day and save. Try Gokarna with Food and Nature. A local route uses interest tags, geography, time and budget. Notes remain for your review. Try an unsupported city and choose **Start manually**. Use Control-C to stop Vite.

**Ordinary frontend.** Copy the example once if needed. A blank Worker URL keeps AI off.

```bash
cp -n .env.example .env.local
npm run dev
```

**Local Worker.** Stop the frontend with Control-C. In Terminal A run the following from the repo root.

```bash
npm run worker
```

This runs the project's pinned Wrangler CLI in a local environment with a SQLite quota store and **no AI binding**. The missing binding warning is expected. In Terminal B open the same folder with Node 24 and run

```bash
npm --prefix workers/tripwise-ai run smoke:fixture
VITE_WORKER_URL=http://localhost:8787 VITE_TURNSTILE_SITE_KEY= npm run dev
```

Expect a one-request fixture result. Visit [localhost:3000](http://localhost:3000) and use **Generate demo itinerary**. The Worker returns test placeholders labelled **Demo fixture**. No live AI quota is used. Repeating identical input within 90 seconds can return 409. Stop both terminals with Control-C. Avoid running plain Wrangler dev against the real AI binding because that can consume inference quota remotely.

## 3. Test before connecting anything

Use a Mac with [Chrome](https://www.google.com/chrome/) installed for the last two automated checks. These run in disposable browser profiles and a separate `.qa/` build. They do not use your live Worker. Keep ports 3000, 4173, 4261 and 8787 free for the corresponding commands.

```bash
npm run typecheck
npm test
npm --prefix workers/tripwise-ai run check
npm run e2e
npm run benchmark
npm run build
npm run preview
```

The check command bundles the Worker without uploading. The last command serves `dist/` at [localhost:4173](http://localhost:4173) if available. Open a trip, save it and wait for the service worker to activate in Chrome DevTools → Application → Service workers. Set Network to Offline, reload, reopen **Saved trips**, edit, export and save. Switch back to Online afterwards. Use **PDF** and choose **Save as PDF** in the system print dialog. The ICS export uses floating wall times. Verify the calendar's local timezone, especially across flights. Unscheduled items are omitted from the calendar and called out on screen. The development server does not install an offline cache.

## 4. Find your existing Firebase project

The repository's `.firebaserc` maps default to `tripwise-travel-ai`. Both original workflows referenced the same project and the secret `FIREBASE_SERVICE_ACCOUNT_TRIPWISE_TRAVEL_AI`. Its public [web.app site](https://tripwise-travel-ai.web.app/) served the old Tripwise page during review. The prior app used a local browser Gemini key, had two Google SDKs and browser storage, and depended on CDN scripts. Its README mentioned Firebase AI Logic, but no Firebase Auth, database or Firebase client initialization was active in the reviewed app. Its env example had comments only. The new frontend requires no Firebase credentials, login, database, App Check, Cloud Functions or billing upgrade. The console's current plan and permissions require owner verification.

1. Sign in at [Firebase console](https://console.firebase.google.com/) with the Google account that owns the project. Open [tripwise-travel-ai](https://console.firebase.google.com/project/tripwise-travel-ai/overview). Verify **Project settings → General → Project ID**.
2. Check the plan badge or **Usage and billing → Details & settings**. Confirm **Spark**. Stop if a billing account is linked, Blaze is shown or an upgrade is requested. Do not change billing on an existing project as part of this setup.
3. Open **Hosting & Serverless → Hosting**. Confirm the site ID is `tripwise-travel-ai`, check the existing domains and record the current live release and version. Leave the existing site and its DNS in place. Use classic Hosting.
4. Install the [Firebase CLI](https://firebase.google.com/docs/cli) with the same active Node. With nvm, global tools are specific to the selected Node version. Login opens a Google authorization page.

```bash
npm install -g firebase-tools@15.28.1
firebase --version
firebase login
firebase projects:list
firebase use tripwise-travel-ai
firebase hosting:sites:list --project tripwise-travel-ai
firebase hosting:channel:list --project tripwise-travel-ai
cat .firebaserc firebase.json
```

Check site ID and account if any command fails. No `firebase init` or new project is needed. [Hosting configuration](https://firebase.google.com/docs/hosting/full-config) serves Vite output, rewrites unknown paths to the SPA, caches hashed assets for a year and revalidates the shell, service worker and local SVGs. Security headers restrict scripts, origins, embedding, camera, microphone and geolocation. The default policy supports HTTPS workers.dev endpoints. Use that domain for this setup.

## 5. Select Workers Free and connect the native model

Stop after the local checks if you do not yet want to create cloud resources. The following steps are for the owner when authorized. The [detailed Worker guide](WORKER.md) includes the full variable table and primary sources.

1. Sign in at [Cloudflare](https://dash.cloudflare.com/). Select or create a free account. Check **Workers & Pages** usage and **Billing → Subscriptions** for **Workers Free**. A free DNS zone alone does not confirm this. Avoid Workers Paid, AI Gateway credits and payment prompts. You do not need a domain transfer.
2. Look for an existing Worker named `tripwise-ai`. Deploy only if the name is available or is your intended TripWise Worker. If prompted, select a workers.dev subdomain. The first deploy creates the Worker and SQLite-backed Durable Object namespace. Stop on an unexpected overwrite prompt.
3. Wrangler was installed with the Worker package. Authenticate in your browser and verify the selected account ID. For multiple accounts, export `CLOUDFLARE_ACCOUNT_ID` with the intended ID in your terminal.

```bash
cd workers/tripwise-ai
npx wrangler --version
npx wrangler login
npx wrangler whoami
cat wrangler.jsonc
npm run check
cd ../..
```

The binding named `AI` is already in Wrangler configuration. The Worker calls `@cf/openai/gpt-oss-20b` via Cloudflare. No OpenAI subscription, key or external inference login is involved. Check the [model card](https://developers.cloudflare.com/workers-ai/models/gpt-oss-20b/) and [Free eligibility](https://developers.cloudflare.com/workers-ai/platform/pricing/) before enabling it. Confirm rate-limit namespace 81731 is unused by other bindings. Defaults are 6 requests/minute/IP at the edge and persistent caps of 3/IP/day, 3/browser/day and 40/day globally. These count attempts, including explicit repairs. The global cap is an application safeguard. Account plan enforcement remains essential.

**When authorized to deploy the Worker**, run one of these from the root. The first uses the checked-in defaults. The second example shows how to reduce the caps instead.

```bash
npm run worker:deploy
# Alternative with lower limits
# npm --prefix workers/tripwise-ai run deploy -- --var GLOBAL_DAILY:20 --var IP_DAILY:2 --var SESSION_DAILY:2
```

Copy the URL that Wrangler prints. **Repeat wanted overrides on every subsequent deploy.** The commands below assume default limits. The Worker allows the project's web.app and firebaseapp.com origins. Leave Turnstile off for the first smoke check.

## 6. Run one controlled live request and configure the frontend

Substitute your exact public Worker origin without a trailing slash. This opt-in smoke test uses one live inference and reports validation latency and activity count. It will not retry. Check the Cloudflare dashboard for usage afterwards. Stop on a failed result and diagnose it before requesting more inference.

```bash
export TRIPWISE_WORKER_URL=https://tripwise-ai.YOUR-SUBDOMAIN.workers.dev
export TRIPWISE_ORIGIN=https://tripwise-travel-ai.web.app
TRIPWISE_LIVE=1 npm run smoke
```

These values are public build settings. Use the same terminal. To preserve existing local settings, export them as shown, or enter the values in `.env.local` using `open -e .env.local`. Restart Vite or rebuild after changes.

```bash
export VITE_WORKER_URL="$TRIPWISE_WORKER_URL"
export VITE_WEATHER=true
export VITE_TURNSTILE_SITE_KEY=
npm run build
```

- Set `VITE_WEATHER=false` if your use does not meet the [noncommercial weather terms](https://open-meteo.com/en/terms). Weather and geocoding are optional. See [maps, weather and booking searches](TRAVEL_SERVICES.md).
- Never put tokens, passwords, service account JSON or private keys in `VITE_*`. For authorized GitHub builds set the same three public **Variables** in **Settings → Secrets and variables → Actions → Variables**. GitHub does not read a Mac's local env files. The manual release workflow uses VITE_WORKER_URL. Automatic PR builds use a separate VITE_PREVIEW_WORKER_URL variable and default to local guides because each new preview domain needs explicit Worker approval. To test an AI-enabled preview independently, use the CLI channel below with VITE_WORKER_URL exported.
- To test a real Worker on the local Vite origin, include `http://localhost:3000` in the explicit Worker allowlist using the command in section 7 and run `npm run dev` in this shell. Restore the production-only allowlist after testing.
- Optional [Turnstile](https://developers.cloudflare.com/turnstile/get-started/) can limit abuse. Create a free managed widget only with approval. Add exact hostname entries for the preview and intended live domains. Set `VITE_TURNSTILE_SITE_KEY` to the public site key and rebuild. In `workers/tripwise-ai` run `npx wrangler secret put TURNSTILE_SECRET --env=""` and paste the secret only at the prompt. This publishes a Worker version. It verifies the token, hostname and action `itinerary`. Use a fresh widget token for any later live smoke check. The frontend site key alone does not enforce protection.

## 7. Review a Firebase preview

Open the draft pull request under [GitHub → Pull requests](https://github.com/jayanthwritescode/TripWise/pulls) and inspect **Files changed**, **Checks** and the Firebase preview comment. The same-repository workflow reuses the existing Firebase service account if available. The separate verify job runs tests, a Wrangler dry run and a build. Forks get verification only. Without preview credentials, use the local CLI after owner approval. A preview has its own origin and separate browser storage. Anyone with its URL can visit it.

```bash
npm run hosting:preview
```

This builds and deploys a seven-day channel called `tripwise-review`. The equivalent direct command after a fresh build is

```bash
firebase hosting:channel:deploy tripwise-review --expires 7d --no-authorized-domains --project tripwise-travel-ai
```

For a connected preview, use the exact HTTPS origin from the CLI or PR comment. Do not include a path, trailing slash or a wildcard. This command deploys a new Worker version. Include any limit overrides you chose earlier.

```bash
export PREVIEW_ORIGIN=https://YOUR-EXACT-PREVIEW.web.app
export ORIGINS="https://tripwise-travel-ai.web.app,https://tripwise-travel-ai.firebaseapp.com,$PREVIEW_ORIGIN"
npm --prefix workers/tripwise-ai run deploy -- --var "ALLOWED_ORIGINS:$ORIGINS"
```

Verify sample and manual planning first. Then, if enabled and within quota, submit one short AI trip using invented preferences. Confirm the AI label, correct dates, reasonable locations and estimates. Check keyboard navigation, a phone width, save and reload, offline editing, fixed bookings, map attribution, directions, weather, booking searches and both exports. Avoid submitting real bookings. A preview with a blank Worker URL is intentionally local-only.

## 8. Release only after explicit approval

Merging this branch will replace the previous push-to-main deployment trigger with a manually confirmed workflow. Review and merge separately only after approval. Keep the tested Worker and production domains configured. Remove temporary origins by deploying the regular Worker configuration again, keeping any custom limits. Confirm the current Hosting release is available for rollback.

Before promoting, verify the chosen preview is connected to the correct Worker. An automatic local-only PR build would disable live AI if promoted. Prefer promoting the exact reviewed preview. This command **replaces live Hosting content and configuration**. For a GitHub-created preview use its actual channel ID from the channel list in place of `tripwise-review`.

```bash
firebase hosting:clone tripwise-travel-ai:tripwise-review tripwise-travel-ai:live --project tripwise-travel-ai
```

Alternatively use **one** of the following after approval. Run `npm run hosting:release` from the approved commit with the intended public environment, or use **Actions → Release approved TripWise frontend → Run workflow**, select main and type the project ID. Those paths rebuild. Verify both existing domains, the release entry and your smoke checklist.

### Roll back

In [Firebase Hosting](https://console.firebase.google.com/project/tripwise-travel-ai/hosting), open **Release history**, find the last good version and use **⋮ → Roll back**. This makes a new release for the older version. See [Firebase channel and rollback documentation](https://firebase.google.com/docs/hosting/manage-hosting-resources). Reload while online. The service worker fetches the released HTML on navigation and falls back to the cached shell on connection failure. Close old tabs to allow an update to activate. If needed, unregister only the TripWise worker under DevTools → Application → Service workers and reload. Avoid clearing site storage because it includes saved trips.

A Hosting rollback does not change the Worker. To halt AI quickly, run the following from the root when authorized, then inspect Worker versions as described in [WORKER.md](WORKER.md).

```bash
npm --prefix workers/tripwise-ai run deploy -- --var ENABLED:false
```

## 9. Monitor and troubleshoot

- [Firebase Hosting quotas](https://firebase.google.com/docs/hosting/usage-quotas-pricing) are shared across previews and live releases. Monitor **Hosting → Usage** and **Usage and billing**. The documented free amounts are 10 GB storage and 10 GB/month transfer. Storage exhaustion can block deploys. Transfer exhaustion can disable serving until the next month. A first-time visitor cannot load a disabled site. Existing offline copies depend on browser cache retention.
- [Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/) provides 10,000 neurons per account per day, reset at 00:00 UTC. Monitor **Workers AI → Usage**, Worker errors and Durable Object usage. Other Workers can consume the same allowance. A 429, failed upstream call, disabled Worker or unavailable quota store leaves samples, manual plans and supported local routes usable.
- **CLI login or wrong project** — run `firebase login --reauth`, `firebase projects:list` and verify the account. If the site ID differs, stop before publishing. Never use an old key as a workaround. For Cloudflare, check `npx wrangler whoami` from the Worker folder.
- **No AI button** — check the build-time URL, online status and whether you started fixture mode. Rebuild and reopen the site. For CORS failures, confirm the exact origin, HTTPS endpoint and CSP. For a 403 check Turnstile action and allowed hostnames. A 409 usually means recent identical input. A 502 can offer one manual repair. A 503 can indicate quota, binding or provider failure. See the [Worker recovery table](WORKER.md).
- **Preview missing** — inspect Actions logs for skipped preview credentials or Firebase permission errors. Rebuild and run the preview command locally using your authorized login. A missing preview service account does not prevent local testing.
- **No map or forecast** — try the ordered list and directions links. Unverified places may have no pins. Forecasts are date-limited and need internet access. Booking links can lose parameters. Check details on the provider's site.
- **Where did my trips go?** — return to the exact domain, browser and profile used to save. Compatible old `tripwise_saved_trips` entries import on first use. Their times are approximate and old flight/hotel names are retained as summary text. The original store remains separate. The old browser Gemini key is never read or sent. If previously used, remove just `tripwise_gemini_key` in DevTools → Application → Local Storage and revoke obsolete developer keys with their issuer.
- **Provider policy changes** — recheck [Cloudflare model availability](https://developers.cloudflare.com/workers-ai/models/gpt-oss-20b/), Firebase quotas and applicable terms before release. [Gemini](GEMINI.md) is a separate, inactive development option. No paid fallback is configured.
