<!-- Animated project identity: external SVGs need internet access. -->
<div align="center">
<img src="https://capsule-render.vercel.app/api?type=waving&height=220&color=0:0F766E,50:0D9488,100:164E63&text=BOLOVYAPAARI&fontColor=FFFFFF&fontSize=52&fontAlignY=38&desc=Customer%20%C3%97%20Kirana%20%C3%97%20Distributor&descAlignY=58&descSize=19&animation=fadeIn" width="100%" alt="Bolovyapaari animated banner"/>
<br/>
<img src="https://readme-typing-svg.demolab.com?font=Space+Grotesk&weight=600&size=22&pause=1200&color=0D9488&center=true&vCenter=true&width=760&lines=Voice-first+commerce+for+neighbourhood+businesses;Speak+naturally.+Order+simply.;Connecting+customers%2C+kiranas+and+distributors." alt="Animated project tagline"/>
<br/><br/>
<strong>A voice-first commerce concept designed around the way neighbourhood businesses communicate.</strong>
<br/><br/>
<a href="docs/PRODUCT_OVERVIEW.md">Product</a> · <a href="docs/ARCHITECTURE.md">Architecture</a> · <a href="docs/ROADMAP.md">Roadmap</a> · <a href="docs/GO_TO_MARKET.md">Go-to-Market</a> · <a href="docs/DEPENDENCIES_AND_RISKS.md">Dependencies & Risks</a>
</div>

---

## The idea

A neighbourhood kirana store is more than a place to buy groceries. It is a local network of customers, shopkeepers and distributors that runs on trust, familiarity and fast communication.

Yet taking orders, checking stock and coordinating replenishment can still involve calls, messages and manual updates.

**Bolovyapaari explores a simpler interface: conversation.**

The product direction is a connected platform with dedicated experiences for three stakeholders:

| Stakeholder | Intended experience |
|---|---|
| **Customer** | Discover products, speak an order, review a cart and confirm it. |
| **Kirana / Retailer** | Manage incoming orders, product availability and replenishment needs. |
| **Distributor** | Receive retailer stock requirements and coordinate supply. |

The long-term goal is not to add a chatbot to grocery shopping. It is to connect everyday commerce workflows across all three stakeholders.

## What makes it different?

- **Voice-first interaction:** Reduce dependence on typing and complex forms for common grocery actions.
- **Local-language direction:** Start with English and Kannada; code-switching is an important challenge to solve.
- **Connected workflow:** Design around customer ordering, retailer fulfilment and distributor replenishment.
- **Local speech-processing approach:** The current architecture is designed around self-hosted Whisper rather than a mandatory per-minute voice API.

These are product goals, not proven market advantages. They need validation with real stores and customers.

## Current build snapshot

> **Honest status:** The application has been developed in a local working environment, but this remote GitHub repository currently contains project documentation rather than the complete application source code.

### Implemented in local development

- Next.js application structure with customer, retailer and distributor dashboard experiences.
- Customer product catalogue and draft-cart workflow.
- Voice-command parsing for basic grocery intents.
- Product matching against the catalogue.
- English and Kannada command handling in application logic.
- Existing order review and confirmation flow.
- Integration path from speech transcription to the customer command handler.

### In progress / not yet verified

- Reliable startup of the local Python Whisper service on the target Windows environment.
- End-to-end microphone recording and real Whisper transcription.
- Real-world English and Kannada accuracy, including Bengaluru-style Kannada-English code-switching.
- Complete customer → retailer → distributor order lifecycle.
- Live inventory synchronisation across roles.

Automated voice-flow tests, TypeScript type checking and a production build were reported as passing during development. **Real microphone transcription has not yet been verified in the current environment.** See [Development Status](docs/DEVELOPMENT_STATUS.md).

## How the voice flow is designed

<pre>
Customer speaks
      |
      v
Browser records audio
      |
      v
Next.js transcription API
      |
      v
Local Python speech service
(FastAPI + Faster-Whisper)
      |
      v
Transcript returned to app
      |
      v
Customer command parser
      |
      v
Product catalogue + stock/price checks
      |
      v
Draft cart → customer review → confirmation
</pre>

The speech service is a separate process. The browser should not call the Python service directly or receive its authentication token. The Next.js server is the intended boundary between the client and speech service.

## Technology direction

| Layer | Technology | Responsibility |
|---|---|---|
| Web application | Next.js, React, TypeScript | Role-based user experiences and application routes |
| Data | PostgreSQL | Structured product, order and inventory data |
| Speech service | Python, FastAPI, Uvicorn | Local transcription service |
| Speech model | Faster-Whisper | Speech-to-text inference |
| Initial languages | English, Kannada | First language targets |

The exact deployment topology, database hosting provider and production infrastructure remain subject to validation.

## Roadmap

| Phase | Focus | Intended outcome |
|---|---|---|
| **01 — Stabilise voice** | Start Whisper reliably; test real audio; improve errors and latency | Verified speech-to-command flow |
| **02 — Connect commerce** | Customer orders, retailer acceptance and distributor replenishment | End-to-end order lifecycle |
| **03 — Synchronise stock** | Inventory updates, low-stock signals and order history | Consistent availability |
| **04 — Pilot locally** | Observe stores, measure usability and iterate | Evidence-led improvements |
| **05 — Expand carefully** | Improve language support and repeatable onboarding | Neighbourhood-by-neighbourhood growth |

See the [detailed roadmap](docs/ROADMAP.md). Proposed pilot sizes and success measures are planning targets, not achieved traction.

## Go-to-market direction

Bolovyapaari is planned as a Bengaluru-first product:

1. Interview kirana shopkeepers and observe current order and replenishment workflows.
2. Validate the most painful tasks before adding more features.
3. Run a small pilot with a limited number of stores and distributors.
4. Measure order completion time, voice-command success, stock accuracy and repeat usage.
5. Expand only when the pilot demonstrates clear value.

Read the [Go-to-Market Plan](docs/GO_TO_MARKET.md).

## Repository guide

| Document | What it covers |
|---|---|
| [Product Overview](docs/PRODUCT_OVERVIEW.md) | Problem, users, solution, scope and principles |
| [Architecture](docs/ARCHITECTURE.md) | Components, voice flow, trust boundaries and data flow |
| [Development Status](docs/DEVELOPMENT_STATUS.md) | Implemented work, unverified integration and repository limitations |
| [Roadmap](docs/ROADMAP.md) | Phased implementation plan and validation gates |
| [Dependencies & Risks](docs/DEPENDENCIES_AND_RISKS.md) | Models, APIs, cost drivers, availability risks and mitigations |
| [Go-to-Market](docs/GO_TO_MARKET.md) | Bengaluru pilot, onboarding, channels and metrics |
| [Contributing](CONTRIBUTING.md) | How to propose changes and report issues |

## Project principles

- **Useful before impressive:** Solve a real workflow before adding AI for its own sake.
- **Honest progress:** Clearly label shipped, in-progress and planned capabilities.
- **Human confirmation:** Voice prepares actions; consequential orders remain reviewable and confirmable.
- **Privacy by design:** Keep secrets server-side and minimise unnecessary audio retention.
- **Field validation:** Treat shopkeeper feedback and measured pilot outcomes as the source of truth.

---

## Things that still need to be fixed

This is the active project checklist. These are known gaps or work that must be verified—not completed features.

- [ ] **Publish the actual application source code.** This remote repository is currently documentation-first and does not yet contain the local Next.js/Python application.
- [ ] **Make Windows Whisper startup reproducible.** Fix Python interpreter discovery so a genuine Python 3.11+ installation is selected instead of incorrectly rejecting the WindowsApps alias.
- [ ] **Verify speech-service setup end to end.** Create or reuse the virtual environment, install dependencies and start FastAPI/Uvicorn on the configured local port.
- [ ] **Verify token handling.** Confirm the same private service token is configured on the Next.js server and Python service. Never commit environment files or print token values.
- [ ] **Test real microphone transcription.** Confirm one recording produces one transcription request and a usable transcript.
- [ ] **Validate English and Kannada audio.** Test varied speakers, accents, quantities, product names and noisy shop conditions. Add explicit Kannada-English code-switching tests.
- [ ] **Harden product matching.** Handle aliases, spelling variation, quantity units, ambiguous products, unavailable stock and price changes.
- [ ] **Complete the retailer workflow.** Ensure customer orders appear reliably and can be accepted, rejected or fulfilled.
- [ ] **Complete the distributor workflow.** Connect retailer replenishment requests to distributor-side order handling.
- [ ] **Implement consistent inventory updates.** Define stock ownership, update rules, concurrency handling and low-stock behaviour.
- [ ] **Add operational safeguards.** Add request limits, timeouts, safe retries, structured logs without secrets and clear service-unavailable messages.
- [ ] **Add deployment and CI checks.** Document supported environments and automate linting, type checking, tests and build verification.
- [ ] **Run a Bengaluru field pilot.** Validate willingness to use the product, operational benefit, language preference and sustainable pricing.

<div align="center">

**Bolovyapaari — Customer × Kirana × Distributor**

*Making neighbourhood commerce more conversational and connected.*

<img src="https://capsule-render.vercel.app/api?type=waving&section=footer&height=110&color=0:164E63,50:0D9488,100:0F766E" width="100%" alt="Animated footer wave"/>

</div>
