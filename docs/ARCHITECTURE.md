# Project architecture

Bolovyapaari is a local, role-based commerce prototype. One Next.js app serves customer, kirana shopkeeper and distributor screens. The app routes enforce the role for each operation and use PostgreSQL as the shared source of catalogue, inventory, cart, order, replenishment and activity data.

## Request path

```text
Browser dashboard
       │
       ├── Customer voice / typed command ──> command parser ──> existing cart actions
       │
       └── Customer, shopkeeper or distributor action
                         │
                         ▼
                authenticated Next.js API route
                         │
                         ▼
               PostgreSQL transaction / query
                         │
                         ▼
                 refreshed role dashboard
```

Voice transcription is a separate local service boundary: the browser records only while the user is speaking, the Next.js transcription route authenticates the request and forwards it to the optional local FastAPI/faster-whisper service. The transcript then enters the same customer command path as typed text. Browser SpeechSynthesis is an optional output; visible text remains the fallback.

## Main directories

- `src/app/api/`: role-checked session, dashboard, catalogue and commerce endpoints.
- `src/components/`: responsive role dashboards and reusable voice interface.
- `src/lib/auth/`: signed local demo session and role authorization helpers.
- `src/lib/speech-to-text/`: provider contract and local Whisper client.
- `db/init/`: ordered PostgreSQL schema and sample catalogue setup.
- `speech-service/`: optional local Python transcription service.
- `scripts/`: voice parser tests, speech-service helpers and demo workflow verification.
- `docs/`: demo materials, speech setup, project status and this architecture note.

## Data and safety boundaries

- Catalogue prices and availability come from the database; the storefront does not hardcode sale prices.
- Customer order creation requires review and explicit confirmation.
- Shop stock decreases when the shopkeeper accepts a customer order.
- A distributor quantity proposal remains pending until the shopkeeper approves it.
- Transactional operations and role checks remain on the server.
- Local demo role selection is not production identity verification.

## Local runtime

`docker compose up --build` starts PostgreSQL and the Next.js app without optional provider credentials. Whisper runs separately on the host when configured; it is not required for loading the main screen or using text and catalogue controls. See [speech-to-text.md](speech-to-text.md) for its optional setup.
