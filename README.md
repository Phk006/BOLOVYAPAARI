<!-- Animated project identity. These remote SVGs are decorative; the project remains usable if they are unavailable. -->
<div align="center">
  <img src="https://capsule-render.vercel.app/api?type=waving&height=230&color=0:0F766E,50:0D9488,100:164E63&text=BOLOVYAPAARI&fontColor=FFFFFF&fontSize=54&fontAlignY=38&desc=Customer%20%C3%97%20Kirana%20%C3%97%20Distributor&descAlignY=59&descSize=19&animation=fadeIn" width="100%" alt="Animated Bolovyapaari banner" />
  <br />
  <img src="https://readme-typing-svg.demolab.com?font=Space+Grotesk&weight=600&size=21&pause=1300&color=0D9488&center=true&vCenter=true&width=780&lines=Speak+naturally.+Shop+locally.;One+connected+workflow+for+customers%2C+kiranas+and+distributors.;Built+for+the+voice+of+neighbourhood+commerce." alt="Animated project tagline" />
  <br /><br />
  <a href="#the-idea">The idea</a> ·
  <a href="#features-in-the-current-prototype">Prototype</a> ·
  <a href="#start-with-docker">Run locally</a> ·
  <a href="#project-documents">Documentation</a> ·
  <a href="#fixes-still-needed-before-launch">What's next</a>
  <br /><br />
  <img src="https://img.shields.io/badge/status-working%20demo-0D9488?style=for-the-badge" alt="Working demo status" />
  <img src="https://img.shields.io/badge/stack-Next.js%20%7C%20PostgreSQL%20%7C%20Whisper-164E63?style=for-the-badge" alt="Technology stack" />
  <img src="https://img.shields.io/badge/languages-English%20%2B%20Kannada-0F766E?style=for-the-badge" alt="Initial language support" />
</div>

---

# Bolovyapaari

**India’s voice-first local commerce network** connects neighbourhood customers, kirana stores and distributors through one shared grocery and replenishment workflow.

This repository currently contains a working, Docker-first demonstration prototype. It starts in local demo mode and does not require API keys, hosted services, payment credentials or a real `.env` file.

The customer storefront takes cues from grocery delivery apps such as [Swiggy Instamart](https://www.swiggy.com/instamart/) and [Blinkit](https://blinkit.com/): searchable essentials, category browsing, clear stock and pricing, and an always-visible basket. Bolovyapaari uses its own visual identity and live local catalogue rather than copied brand assets or invented offers.

<p align="center">
  <img src="docs/assets/bolovyapaari-flow.svg" alt="Animated Bolovyapaari customer, kirana and distributor workflow" width="900" />
</p>

## Features in the current prototype

- Separate customer, kirana shopkeeper and distributor views with server-validated role sessions.
- A sample catalogue and shared PostgreSQL inventory for Sri Lakshmi Stores and Bengaluru Wholesale Suppliers.
- Customer basket, delivery or pickup selection, price calculation and an explicit order confirmation step.
- Shopkeeper order accept/decline, inventory, low-stock indicators, daily order summary and supplier replenishment requests.
- Distributor stock confirmation, quantity proposal, dispatch and tracking code.
- Explicit shopkeeper approval before a proposed wholesale quantity changes the purchase order.
- Transactional stock changes, duplicate customer-order prevention and activity logging.
- Customer voice shopping with local Whisper speech input and browser speech output in English (India) and Kannada (India), plus a typed-command fallback.
- Local dashboard sync through six-second polling. The UI labels this as demo sync.
- Responsive layouts, lightweight animations, Tailwind CSS, Lucide icons and Framer Motion.
- Grocery-first customer storefront with catalogue search, category filters, stock-aware product cards and a sticky basket.

## Technology

- Next.js 16, React 19 and TypeScript
- Tailwind CSS, Lucide React and Framer Motion
- PostgreSQL 16, accessed through the `pg` library
- Docker Compose with a persistent PostgreSQL volume
- Local faster-whisper through a Python FastAPI service for microphone recognition; browser SpeechSynthesis for spoken responses

## Start with Docker

From the repository root, run:

```sh
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000). Compose starts PostgreSQL, waits for its health check, initializes the schema and sample records, then starts the application. The application is also marked healthy after its HTTP check succeeds.

To stop the containers while keeping demo data:

```sh
docker compose down
```

To reset the local demo dataset and start fresh, remove the demo database volume, then start Compose again:

```sh
docker compose down -v
docker compose up --build
```

The `-v` option deletes the local demo database and its orders. It does not remove project files.

## Demo accounts

Choose an account on the welcome screen. No password is used in demo mode.

| Role | Demo account |
| --- | --- |
| Customer | Ananya Rao |
| Kirana shopkeeper | Ramesh Shetty — Sri Lakshmi Stores |
| Distributor | Bengaluru Wholesale Team — Bengaluru Wholesale Suppliers |

For a quick end-to-end walkthrough, place an order as Ananya, accept it as Ramesh, create a flour replenishment request, offer a reduced quantity as the distributor, approve it as Ramesh, dispatch it, and confirm receipt.

## Project structure

```text
src/
  app/
    api/                  Role-checked session, dashboard and commerce endpoints
    globals.css           Responsive design system and UI styles
    layout.tsx            App metadata and root layout
    page.tsx              App entry point
  components/
    dashboard-client.tsx  Role views and client-side voice/text interactions
  lib/
    customer-voice-commands.ts  Bilingual command parsing and cart draft actions
    speech-to-text/       Whisper provider interface and local transcription client
    activity.ts           Audit activity helper
    auth/                 Signed local demo sessions and role checks
    db.ts                 PostgreSQL pool and transaction helper
db/
  init/                   Ordered schema, seed and catalogue alias scripts
speech-service/           Local CPU faster-whisper service and API tests
scripts/
  verify-demo-workflow.mjs  End-to-end API workflow check
docs/                     Demo guide, architecture, project status and speech setup
docs/assets/              Animated SVG workflow illustration
Idea.docx                 Original project idea
design .app/              Project design brief
Dockerfile
docker-compose.yml
.dockerignore
.env.example
```

## Data model and safety

The SQL schema defines users, stores, distributors, products, inventory, carts, orders, order items, purchase orders, deliveries and activity logs. Store and warehouse stock are separate inventory locations. Order line prices are stored with the order so later catalogue changes do not rewrite its total.

The local demo signs an HTTP-only role session after a user chooses one of the seeded demo accounts. API routes enforce the role before accepting writes. Order creation checks catalogue stock and uses a unique request ID. Shop acceptance decrements inventory in a transaction. Distributor proposals remain separate from the requested quantity until the shopkeeper approves them. Dispatch and receipt update warehouse, delivery and store inventory within transactions.

## Configuration

The Compose stack uses safe local defaults and works without `.env`. To customize local values, copy `.env.example` to `.env` before starting Compose. Do not put production credentials in this demo configuration.

The current prototype runs in `DEMO_MODE=true`. The `SUPABASE_*`, `GEMINI_API_KEY` and `OPENAI_API_KEY` fields in `.env.example` are reserved placeholders; this version does not call those services. It uses local signed demo sessions, PostgreSQL, deterministic catalogue matching and polling instead. Local PostgreSQL is PostgreSQL-compatible but does not provide Supabase Auth or Supabase Realtime.

## Voice capabilities and limitations

Customer and business voice input use local faster-whisper only. The browser records audio, sends it to the authenticated Next.js endpoint, and Next.js forwards it to the local FastAPI speech service. English (`en-IN`) and Kannada (`kn-IN`) locales are supported. Speech output uses browser `SpeechSynthesis` when an appropriate system voice is available; otherwise the response remains visible as text. Typed requests remain available when microphone capture or transcription fails. The application does not silently switch speech recognition providers.

Whisper requires Python 3.11 or 3.12, a private `SPEECH_SERVICE_TOKEN` in `.env`, and the local model download on first startup. CPU INT8 is the default and no GPU or CUDA installation is required. See [docs/speech-to-text.md](docs/speech-to-text.md) for the Windows setup and test commands.

### Start local Whisper on Windows

1. Install Python 3.11 or 3.12 from python.org.
2. Open PowerShell in this project folder. Confirm `.env` has a private `SPEECH_SERVICE_TOKEN`; do not share or paste its value into source code.
3. Start the local speech service:

   ```powershell
   .\scripts\start-speech-service.ps1
   ```

   The script creates/reuses `speech-service/.venv`, installs dependencies, and downloads the small multilingual model on its first run. It runs CPU-only at `127.0.0.1:8001` by default. Leave this terminal open.
4. In another PowerShell window, start the Next.js app with `npm run dev`, then open `http://localhost:3000` and sign in as a customer.

The browser sends one audio upload after recording stops. It does not poll the speech-service health endpoint when the microphone is clicked. Python speech tests and service troubleshooting are documented in [docs/speech-to-text.md](docs/speech-to-text.md).

The shopkeeper and distributor assistants return data-driven local demo responses. They do not represent a live Gemini or OpenAI integration. The demo uses polling rather than live Supabase Realtime. Payments, external delivery providers, production authentication and hosted Supabase configuration are not implemented.

## Build and workflow verification

```sh
npm install
npm run build
npm run verify:demo
```

`verify:demo` calls the running app at `http://localhost:3000` and creates a customer order and purchase-order workflow in the demo database. Run the Docker reset commands above if you want to return to the original sample dataset.

## Project documents

- [Architecture and data boundaries](docs/ARCHITECTURE.md)
- [Product overview](docs/PRODUCT_OVERVIEW.md)
- [Development status and verification](docs/DEVELOPMENT_STATUS.md)
- [Roadmap](docs/ROADMAP.md)
- [Dependencies and risks](docs/DEPENDENCIES_AND_RISKS.md)
- [Go-to-market plan](docs/GO_TO_MARKET.md)
- [Contribution guide](CONTRIBUTING.md)
- [Current status and production fixes](docs/PROJECT_STATUS.md)
- [Under-three-minute demo script](docs/DEMO_SCRIPT.md)
- [End-to-end demo checklist](docs/DEMO_CHECKLIST.md)
- [Pitch outline](docs/PITCH_OUTLINE.md)
- [Optional local Whisper setup](docs/speech-to-text.md)
- [Original project idea](Idea.docx)
- [Design brief](<design .app/BOLOVYAPAARI.docx>)

## Fixes still needed before launch

- [ ] Replace demo role selection with production customer/store authentication and membership management.
- [ ] Configure hosted database operations, migrations, backups, monitoring and recovery.
- [ ] Verify local Whisper startup and actual microphone-to-transcript flow on supported Windows setups; validate Kannada and English with target speakers and devices.
- [ ] Add production security review, rate limits, operational alerting and privacy/retention policies.
- [ ] Add browser end-to-end and accessibility checks across desktop and mobile breakpoints.
- [ ] Integrate real payment, delivery and notification providers after choosing their contracts.
- [ ] Run a small Bengaluru kirana pilot and measure order completion, stock accuracy and repeat usage.

See [Project status and next fixes](docs/PROJECT_STATUS.md) and [Development status](docs/DEVELOPMENT_STATUS.md) for implementation notes and limitations.

## License

MIT. See [LICENSE](LICENSE).
