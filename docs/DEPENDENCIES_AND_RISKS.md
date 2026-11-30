# Dependencies, Cost Drivers & Risks

This document separates software licensing from the cost of operating a service. Prices vary by hosting region, hardware, usage and provider; no unverified fixed price is presented as a quote.

## Current dependency direction

| Dependency | Purpose | Availability / cost model | Main risks | Mitigation |
|---|---|---|---|---|
| Python 3.11+ | Speech-service runtime | Open-source; no per-request licence fee | Interpreter/path mismatch, environment drift | Pin supported versions; test startup on Windows and deployment OS |
| Faster-Whisper | Local speech recognition | Open-source runtime; no mandatory per-minute API fee when self-hosted | CPU latency, RAM use, model download and quality | Benchmark model sizes; configure device/compute type; warm model deliberately |
| Whisper model weights | Speech model | Download required; review model and distribution terms | Download availability, storage, licensing | Document model source/version/checksum and review licence before commercial use |
| FastAPI + Uvicorn | HTTP service | Open-source; no mandatory API usage fee | Crashes, concurrency and request handling | Health/readiness checks, timeouts, process supervision and monitoring |
| Next.js | Web app and API gateway | Open-source framework; hosting may be paid | Deployment limits and serverless/runtime constraints | Choose hosting based on workload; keep inference out of unsuitable short-lived functions |
| PostgreSQL | Structured application data | Open-source database; managed hosting, backups and storage may cost | Availability, backup failure, schema changes and concurrent updates | Backups, migrations, monitoring and transaction-safe stock updates |
| Hosting / compute | Run app, database and speech model | Usage-based or fixed infrastructure cost | Unpredictable usage, model memory and scaling cost | Load test, set budgets/alerts and measure per-store usage |

## Voice-provider and model strategy
The current design is intended to use a locally hosted Faster-Whisper service. It does not require a paid external voice API for each transcription request. This does **not** mean speech is free to operate: compute, storage, bandwidth, maintenance and monitoring still cost money.

Managed speech APIs may be evaluated later if local inference cannot meet latency, accuracy, language or availability requirements. They are not current mandatory dependencies and should not be described as integrated.

## Cost categories to estimate during pilot
1. Application hosting and bandwidth.
2. PostgreSQL hosting, storage and backups.
3. Speech inference compute and model storage.
4. Monitoring, logs and error tracking.
5. Domain, email and notification services if introduced.
6. Onboarding, support and field operations.

Obtain current provider quotes before putting INR figures into a financial plan. Estimate cost per active store and per successful order, not just monthly server cost.

## Risk register

| Risk | Impact | Mitigation / validation |
|---|---|---|
| Kannada or code-switched speech is misrecognised | Wrong product or quantity | Test representative speakers; confirm ambiguous commands; provide editable cart |
| Noisy store environment | Low transcription quality | Field-test in real shops; measure error rates; support manual correction |
| CPU inference is too slow | Poor user experience | Benchmark model sizes and hardware; evaluate GPU or managed alternatives only if justified |
| Speech service unavailable | Voice actions fail | Clear error state, manual entry fallback, supervision and monitoring |
| Product matching selects wrong SKU | Incorrect order | Catalogue aliases, quantity/unit parsing, price/stock validation and confirmation |
| Inventory becomes stale | Stock disputes or failed fulfilment | Define stock ownership, update rules and concurrency controls |
| Secrets leak into repository or browser | Security incident | Ignore environment files, use server-side secrets, rotate tokens and scan commits |
| Audio/transcript data retained unnecessarily | Privacy exposure | Minimise retention, define deletion policy and disclose processing |
| Retailers do not adopt the workflow | Weak product-market fit | Observe existing workflows and co-design the pilot |
| Distributor participation is difficult | Incomplete supply-side value | Start with a small number of willing partners and manual-assisted workflows |

## Security checklist
- [ ] Keep environment files and real credentials out of Git.
- [ ] Commit only placeholder example configuration.
- [ ] Keep the speech-service token on the server.
- [ ] Validate upload size, media type and duration.
- [ ] Restrict speech-service network exposure.
- [ ] Avoid logging secrets, raw audio or sensitive customer data.
- [ ] Define audio retention and deletion behaviour.
- [ ] Review model and dependency licences before commercial use.
