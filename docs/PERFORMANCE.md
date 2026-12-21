# TripWise checks and performance

Local measurements on 21 December 2026 used Node 24.24, macOS arm64 and headless Chrome 159.0.8154.112. They characterize one machine, a loopback Vite preview and controlled fixtures. They cannot predict a visitor's network, a Firebase cold visit, or live inference performance.

## Reproduce

From the repository root run `npm run setup`, then `npm run benchmark` with Google Chrome installed. The test builds an isolated production-mode bundle pointing at a reserved invalid domain, intercepts the POST in Playwright and supplies a known three-day Jaipur plan. Service workers are blocked in the benchmark to avoid cache reuse. Five fresh contexts open a sample and five more request the fixture. The browser records navigation timing and User Timing marks. Medians below use the standalone benchmark, without concurrent browser tests.

| Measurement | Result | Boundary |
| --- | ---: | --- |
| Landing load | 37 ms | Navigation start to load event end, ten navigations |
| First contentful paint | 68 ms | Browser paint timing |
| Interactive sample | 8.6 ms | Sample action through mounted editor with handlers |
| Generated fixture validated | 15.5 ms | Request start through intercepted HTTP response and schema validation |
| First usable generated fixture | 25.6 ms | Request start through mounted editor. Also the complete generation time because there is one response and no post-processing requests. |
| Schedule a three-day sample | 1.57 µs | Node mean over 10,000 passes, excluding startup and React |

The actual local Wrangler fixture smoke separately took 58 ms for one request through validation. It returned a one-day placeholder plan. No real model was contacted. For live measurement follow the [explicit smoke procedure](WORKER.md). In browser DevTools, compare the most recent `tripwise:request`, `tripwise:validated` and `tripwise:usable` marks for the same click. No analytics are uploaded.

## Payload and tradeoffs

The default Vite production build measured 366.49 kB initial JavaScript (115.85 kB gzip), 12.01 kB travel tools (4.92 kB gzip) and 150.24 kB Leaflet (43.69 kB gzip). The landing bundle includes the local guides, runtime schemas and editor to avoid waiting for a separate editor import. Fonts and SVG artwork are local. The travel panel is lazy. Map initialization, map tiles, geocoding, weather and Turnstile are independent of rendering a valid itinerary. After the first production load the offline cache also fetches the deferred local chunks. Third-party data and inference results stay out of that cache.

The [estimator](../workers/tripwise-ai/test/estimate.ts) approximates English tokens as characters divided by four and applies [Cloudflare's published rates](https://developers.cloudflare.com/workers-ai/platform/pricing/). A balanced three-day request and short placeholder output estimate 21.6 neurons, or 71.3 at its output cap. A ten-day equivalent estimates 44.2 or 155.3 at its cap. Actual model tokenization, hidden reasoning and account usage can differ. Inspect dashboard totals before increasing application limits.

## Verification scope

- `npm run typecheck` checks the frontend, tests, shared contract and Worker.
- `npm test` covers destination matching, samples, recommendation constraints, scheduling, legacy import, booking links, weather mocks, calendar format, generation, quota reservations, duplicate detection, explicit repairs and invalid responses.
- `npm run e2e` exercises offline reload, save, reordering, booking constraints, editing, PDF rendering, calendar download, dates, quota fallback, explicit repair, cancellation, mobile layout and blocked tiles. All provider responses are intercepted. The benchmark is also included.
- `npm --prefix workers/tripwise-ai run check` verifies the deployable bundle and configured bindings without creating resources. Local fixture mode exercises real loopback HTTP, CORS and a local Durable Object.
- A live Worker, real challenge tokens, actual routing and weather responses, booking site parameter retention, and the account plans must be checked in the intended hosted environment. Verify dates, availability and geography independently before travel.
