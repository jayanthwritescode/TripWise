# TripWise inference Worker

Firebase serves the app. Only a visitor starting generation or asking for a repair should trigger inference. The browser sends the destination, dates, interests, preferences, pace, travelers and daily budget to a separate Cloudflare Worker. Keep passports, identity documents and booking references out of these fields. The Worker uses a native `AI` binding. It needs neither an OpenAI key nor credentials from visitors.

## Start without an account

Run these commands from the repository root with Node 24. The project uses a root lockfile and another inside `workers/tripwise-ai`. The shared contract resolves Zod from the root.

```bash
npm run setup
npm --prefix workers/tripwise-ai run typecheck
npm --prefix workers/tripwise-ai test
npm --prefix workers/tripwise-ai run check
npm --prefix workers/tripwise-ai run estimate
npm run worker
```

The check runs a Wrangler dry run. The development command uses `--env fixture --local`. **The warning that the fixture environment has no AI binding is intentional.** Workers AI [runs inference remotely even during development](https://developers.cloudflare.com/workers-ai/configuration/bindings/). The fixture environment has only local rate limiting and SQLite storage. It returns sample placeholders labeled `fixture`. Use `npm run fixture` separately for the frontend's curated, fully local mode.

In another terminal at the repo root, run

```bash
npm --prefix workers/tripwise-ai run smoke:fixture
VITE_WORKER_URL=http://localhost:8787 npm run dev
```

Open [localhost:3000](http://localhost:3000). A second identical request within 90 seconds can return HTTP 409. Local Wrangler state persists in `.wrangler/`. The fixture limits are deliberately larger for QA.

## Enable the connected experience when authorized

1. Open the [Cloudflare dashboard](https://dash.cloudflare.com/), select the intended account, then open Workers & Pages and review plans and usage. Also check **Billing → Subscriptions**. Confirm **Workers Free**. Stop if asked for a payment method, paid plan or gateway credits. If this account already has Workers Paid, these application limits cannot guarantee zero spend.
2. In Workers & Pages, check whether `tripwise-ai` already exists. Select a workers.dev subdomain if prompted. Deploying creates or updates a Worker and its SQLite Durable Object namespace. Verify ownership of the target name before proceeding. If another project uses that name, pass a unique `--name` on every Worker command targeting the deployment.
3. Confirm the account ID from the dashboard matches Wrangler. On first login, Wrangler opens a browser for Cloudflare OAuth. Run these commands from the repository root.

```bash
cd workers/tripwise-ai
npx wrangler login
npx wrangler whoami
# For multiple accounts, set this to the intended dashboard account ID first.
# export CLOUDFLARE_ACCOUNT_ID=your_account_id
npm run check
cd ../..
```

4. When authorized to create the Worker, run `npm run worker:deploy` from the root. This uses [wrangler.jsonc](../workers/tripwise-ai/wrangler.jsonc) and activates AI with the defaults below. Wrangler provisions `AI`, `ITINERARY_LIMIT` and `QUOTA` on deploy. No separate database or API token is needed. Copy the printed HTTPS workers.dev origin, omitting any trailing slash. For an initially disabled deployment use `npm --prefix workers/tripwise-ai run deploy -- --var ENABLED:false`.
5. With the Worker enabled, run the following **once** for a controlled live test, replacing the example subdomain. It consumes one day-trip generation. There is no retry. The origin must be on the allowlist. Do this before configuring optional Turnstile or supply a fresh valid widget token in `TRIPWISE_TOKEN` for the same origin and action.

```bash
export TRIPWISE_WORKER_URL=https://tripwise-ai.YOUR-SUBDOMAIN.workers.dev
export TRIPWISE_ORIGIN=https://tripwise-travel-ai.web.app
TRIPWISE_LIVE=1 npm run smoke
```

The command expects `source` to be `ai`, the correct destination, one nonempty day, a strict schema match and the expected CORS header. It reports endpoint latency through validation. It never prints a prompt or model answer. Confirm the run in Workers AI usage. Inspect a real trip in the browser for usefulness, geographic plausibility and cost estimates before releasing.

6. Set `VITE_WORKER_URL` in the frontend build environment to that same public Worker origin. Restart the dev server or rebuild. Existing Firebase previews have their own origins. For a preview, explicitly add its exact origin from Firebase, preserving the production domains. The following commands update the Worker only.

```bash
export PREVIEW_ORIGIN=https://YOUR-EXACT-PREVIEW.web.app
export ORIGINS="https://tripwise-travel-ai.web.app,https://tripwise-travel-ai.firebaseapp.com,$PREVIEW_ORIGIN"
npm --prefix workers/tripwise-ai run deploy -- --var "ALLOWED_ORIGINS:$ORIGINS"
```

Remove the temporary origin after review by deploying with the regular production allowlist. Overrides supplied with `--var` apply to **that deployment**. Repeat desired overrides on subsequent deploys. A plain `npm run worker:deploy` restores checked-in public defaults, including enabled inference. Wrangler preserves secrets. Avoid wildcards. CORS limits browsers and can be spoofed by other clients. The daily controls apply to all callers.

## Abuse controls and recovery

| Setting or control | Default and effect |
| --- | --- |
| `ENABLED` | Only `true` allows generation. To pause, run `npm --prefix workers/tripwise-ai run deploy -- --var ENABLED:false`. |
| `IP_DAILY`, `SESSION_DAILY`, `GLOBAL_DAILY` | 3 per IP, 3 per browser ID, 40 across the Worker each UTC day. Generation and repair each consume one reservation, including failures and cancellations. A shared IP may limit multiple travelers. A browser ID can be reset. |
| `ITINERARY_LIMIT` | 6 calls per 60 s per IP for the generation endpoint, approximate per Cloudflare location. The [binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) uses namespace 81731. Check for collisions with other bindings on the account. Its period and limit are binding settings in Wrangler configuration. |
| `QUOTA` | One [SQLite-backed Durable Object](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/) reserves calls transactionally across locations. Missing or unavailable quota controls stop inference. |
| `MAX_GENERATIONS`, `MAX_REPAIRS` | Each is 0 or 1. One request per generation, no automatic retries. One explicit re-generation of the same request after malformed output within 5 minutes and before midnight UTC. It needs the same session and IP, a new Turnstile token when enabled, and remaining budget. |
| `MAX_DAYS`, `MAX_PROMPT_CHARS`, `MAX_OUTPUT_TOKENS` | 10 days, 4,500 characters including instructions and schema, up to 5,400 output tokens scaled by pace and duration. The request body is capped at 4 KiB and preferences at 400 characters. |
| `MODEL`, `OUTPUT_MODE` | `@cf/openai/gpt-oss-20b`, `schema`. Only configure a verified Workers Free model with the same chat contract. No failover. If native schema mode fails in a live test, use `--var OUTPUT_MODE:prompt` on the next deployment to send the schema in instructions. Validation remains mandatory. |
| `TURNSTILE_SECRET` | Optional Worker secret. When set, the Worker requires a [Siteverify](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/) success, exact hostname and action `itinerary` before reservation. |

For optional Turnstile, create a managed widget on Cloudflare's free Turnstile plan for the actual frontend hostnames. Configure the **public** site key as `VITE_TURNSTILE_SITE_KEY` in the frontend build, rebuild and verify the widget loads. Enter the **secret** at the interactive prompt, never in a Vite variable, shell command argument, repository or CI log. This command publishes a new Worker version.

```bash
cd workers/tripwise-ai
npx wrangler secret put TURNSTILE_SECRET --env=""
cd ../..
```

Test one generation from the configured host. Tokens expire after five minutes and work once. A site key alone provides no server enforcement. To turn the check off intentionally, remove the Worker secret and the frontend site key, then rebuild.

### HTTP behavior

`POST /api/itinerary` accepts JSON matching [TripRequest](../shared/contract.ts), an exact Origin and UUID `X-Session-Id`. `X-Turnstile-Token` carries the optional proof. Only send `X-Repair: 1` after a `malformed` response. The Worker owns model, system message, grammar, token limits and tools. Input text is untrusted, and the model has no external tools. Prompt injection can still reduce itinerary quality.

- 400, 413 or 415 — check body, dates, destination, session and JSON content type.
- 403 — check allowlist, token freshness, hostname and widget action. A blocked origin can look like a browser network error.
- 409 — duplicate, pending request, or invalid repair. Successful requests suppress duplicates for 90 seconds. Failed upstream calls have a 10-second cooldown.
- 429 — rate, daily limit or provider capacity. Consult [Workers AI errors](https://developers.cloudflare.com/workers-ai/platform/errors/), especially 3036 for exhausted free allowance. Continue locally.
- 502 — unusable model output. Try one explicit repair when offered. Check schema support, token cap and trip length.
- 503 — check kill switch, Worker variables and bindings, account quotas, timeout and provider status. Inference gets the caller abort signal and a 90-second timeout. A canceled inference can still consume quota.

For a faulty upgrade, review `npx wrangler deployments list --env=""` inside the Worker directory. After approval use `npx wrangler rollback VERSION_ID --env=""` with a known compatible version. Rollback changes code and versioned settings. Durable Object data persists, and migrations can limit rollback. If uncertain, disable generation and use local plans.

## Metering and verification

Cloudflare's [pricing table](https://developers.cloudflare.com/workers-ai/platform/pricing/) lists **10,000 neurons per account per day** on Workers Free, resetting at 00:00 UTC. GPT-OSS-20B is outside the paid-only model list. The listed rates are 18,182 neurons per million input tokens and 27,273 per million output tokens, equivalent to $0.20 and $0.30 respectively. Other workloads share the allowance. Stay on Free and check the dashboard before deployment and periodically thereafter. [Worker limits](https://developers.cloudflare.com/workers/platform/limits/) include 100,000 requests per day and 10 ms CPU per HTTP request. [SQLite Durable Objects on Free](https://developers.cloudflare.com/durable-objects/platform/pricing/) have independent limits, including 100,000 requests per day. Exhaustion of any service can interrupt live generation.

The [model card](https://developers.cloudflare.com/workers-ai/models/gpt-oss-20b/) and [synchronous input schema](https://developers.cloudflare.com/workers-ai/models/gpt-oss-20b/sync-input.json) describe chat messages, output limits and response format. The pinned Cloudflare type definitions accept low reasoning effort and a named JSON schema for chat completions. The separate [JSON Mode guide](https://developers.cloudflare.com/workers-ai/features/json-mode/) lists a smaller model set. Treat schema enforcement as requiring live confirmation. The adapter accepts only final answer fields, validates every plan with Zod, requires one nonempty day for each date, checks the destination and discards provider metadata. Output is advice. Verify expenses, locations, schedules and availability.

The local estimate script divides JSON character counts by four and applies those published neuron rates. A balanced three-day fixture estimates 21.6 neurons for its short sample answer or 71.3 at the 2,220-token output cap. These projections exclude actual tokenizer behavior and hidden reasoning in the fixture. They cannot guarantee request capacity. Check Workers AI usage for real consumption, using the `tripwise` and `itinerary` tags where available. The Worker stores per-day attempt counts, dated hashes of IP, request and session, operation status and reported token counts when supplied. Hashes are pseudonymous. Old entries are pruned by a UTC rollover alarm and on first admission each day. Provider backup retention may differ. TripWise does not log raw prompts, answers or secrets. Review [Workers AI data handling](https://developers.cloudflare.com/workers-ai/platform/data-usage/) for Cloudflare's processing and exceptions.
