# Development status

Last verified: 2026-11-30.

## Repository status

The Next.js app, PostgreSQL initialization scripts, Docker configuration, optional Python Whisper service, tests, demo guides and project documents are present in this repository. `.env.example` contains placeholders; the private root `.env` is ignored by Git. The app starts in local demo mode without loading `.env` or supplying external API keys.

## Implemented prototype flows

- Customer, kirana shopkeeper and distributor dashboards backed by shared PostgreSQL demo data.
- Product search and categories, database catalogue pricing and store availability.
- Customer draft basket and explicit review/confirmation before order creation.
- Shopkeeper order acceptance and inventory changes.
- Distributor stock proposal, shopkeeper approval, dispatch and receipt flow.
- Typed customer commands and the optional local Whisper path through an authenticated Next.js endpoint.
- English and Kannada command matching in application logic, plus browser speech output when an appropriate system voice is available.

These describe implemented local prototype functionality, not a production service or a validated field pilot.

## Verification from the current UI/documentation update

| Check | Result | Evidence / limits |
|---|---|---|
| `npm run test:voice` | Passed, 6/6 | Command parsing, cart draft behavior, Whisper flow and server-side token boundary tests. |
| `npm run typecheck` | Passed | `tsc --noEmit` completed successfully. |
| `npm run build` | Passed | Next.js production build completed and listed the expected application routes. |
| `docker compose config --quiet` | Passed | Compose configuration parsed successfully. |
| `docker compose build app` | Passed | Production image built. |
| Start without `.env` auto-loading | Passed | Compose app became healthy; `http://localhost:3000` returned HTTP 200 and the Bolovyapaari screen. |
| Real microphone recording and transcription | Not tested in this update | Requires a configured Whisper token/service and deliberate microphone use. |
| End-to-end commerce demo script | Not run in this update | `npm run verify:demo` mutates the local demo database by creating test transactions. |

## Remaining verification and launch work

1. Verify Whisper startup on the target Windows installation and test actual English/Kannada microphone recordings. Do not treat a successful Docker build as speech verification.
2. Run `npm run verify:demo` on a resettable demo database to exercise the full order and replenishment journey.
3. Replace local demo role selection with real identity and store membership before any public deployment.
4. Define hosted database operations, backups, rate limits, privacy/retention, monitoring and incident recovery.
5. Integrate real payment, delivery and notification services only after selecting and testing their contracts.
6. Run accessibility and browser end-to-end checks across target mobile and desktop devices; validate speech quality with actual users.

For the active checklist, see [Project status and next fixes](PROJECT_STATUS.md). For local Whisper setup, see [speech-to-text](speech-to-text.md).
