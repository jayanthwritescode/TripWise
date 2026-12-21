# TripWise

Plan a trip by dates, interests, pace and daily budget. Edit each day around bookings, estimate activity costs and export a calendar or print to PDF. Visitors can use TripWise without an account or API key.

[Revival guide for macOS](docs/REVIVAL_GUIDE.md) · [Worker setup](docs/WORKER.md) · [Destination sources](docs/DESTINATIONS.md) · [Travel services](docs/TRAVEL_SERVICES.md) · [Performance](docs/PERFORMANCE.md)

## Run locally

Use Node 24 LTS and npm in the repository root.

```bash
npm run setup
npm run fixture
```

Open [localhost:3000](http://localhost:3000). Try **Explore sample trips** or enter Jaipur. Choose **Plan my trip**, set your interests and select **Create local itinerary**. For other destinations, start manually. Save changes before leaving. Local mode keeps free-text preferences as notes.

## How it works

- **Frontend** — React, TypeScript and Vite, deployed as static assets to Firebase Hosting. Local SVG artwork and bundled fonts. In production the service worker caches only the app shell and local assets. The browser archive stays on this device and origin.
- **Live generation** — the owner deploys the separate [Cloudflare Worker](workers/tripwise-ai) on Workers Free and supplies its public URL at build time. One bounded Workers AI request per generation. Strict schemas, rate limits, durable daily counters, duplicate suppression and optional Turnstile. No automatic model fallback. Only the explicit smoke command or a user action can initiate live inference.
- **Offline** — ten editable samples, 149 curated activities and a deterministic planner. Flexible activities respect order, pace and reserved time slots. Costs are indicative in INR per person. Check place details, transfers and prices before travelling.
- **Travel tools** — optional maps, directions, forecasts and external booking searches. Use the weather feature only when eligible under the provider's noncommercial terms.
- **Compatibility** — the old Gemini key flow has been removed. See the [separate development review](docs/GEMINI.md).

## Checks

```bash
npm run typecheck
npm test
npm run build
npm run e2e
npm run benchmark
npm --prefix workers/tripwise-ai run check
```

The browser checks use an installed Google Chrome and an isolated test build with intercepted requests. The Worker check is a dry run. The [release procedure](docs/REVIVAL_GUIDE.md) covers previews, explicit production approval and rollback.

## License

MIT. Bundled third-party license notices ship at `/licenses.txt`.
