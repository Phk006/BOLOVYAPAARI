# Product Roadmap

This roadmap describes proposed work. It is not a list of completed releases.

## Phase 1 — Stabilise voice interaction
**Goal:** Make the existing voice-to-command path reliable on a supported development environment.
- [ ] Publish application and speech-service source.
- [ ] Fix Python 3.11+ interpreter discovery on Windows.
- [ ] Create/reuse the speech-service virtual environment.
- [ ] Install and pin compatible dependencies.
- [ ] Start FastAPI/Uvicorn reliably.
- [ ] Verify authentication without exposing secrets.
- [ ] Test actual microphone recording and transcription.
- [ ] Test English and Kannada with varied speakers.
- [ ] Test quantities, units, aliases and code-switching.
- [ ] Measure latency and transcription/command success.

**Exit criteria:** A real recording can be transcribed and safely converted into a draft-cart action, with understandable recovery when the service or parser fails.

## Phase 2 — Complete the commerce lifecycle
- [ ] Define order states and allowed transitions.
- [ ] Show new customer orders to the correct retailer.
- [ ] Support retailer accept/reject/fulfil actions.
- [ ] Connect retailer replenishment requests to distributors.
- [ ] Show status updates to relevant stakeholders.
- [ ] Add audit history for important order changes.

**Exit criteria:** A test order can move from customer request through retailer handling and distributor replenishment where required.

## Phase 3 — Inventory and operational reliability
- [ ] Define inventory ownership and update rules.
- [ ] Prevent overselling and handle concurrent updates.
- [ ] Synchronise availability across dashboards.
- [ ] Add low-stock notifications.
- [ ] Add order and inventory history.
- [ ] Add backups, monitoring and operational alerts.

**Exit criteria:** Product availability is consistent and changes are traceable.

## Phase 4 — Bengaluru pilot
Proposed discovery and pilot targets, subject to recruitment and readiness:
- [ ] Interview 15–20 kirana shopkeepers.
- [ ] Recruit an initial pilot cohort of 5–10 stores.
- [ ] Identify participating distributors.
- [ ] Onboard customers around pilot stores.
- [ ] Observe real ordering and replenishment tasks.
- [ ] Measure time saved, successful orders, stock accuracy and repeat usage.
- [ ] Collect qualitative feedback and prioritise changes.

**Exit criteria:** Evidence shows whether the product solves a frequent problem and whether users return to it.

## Phase 5 — Expand based on evidence
- [ ] Improve Kannada-English code-switching.
- [ ] Evaluate additional Indian languages based on pilot demand.
- [ ] Improve retailer onboarding and support.
- [ ] Test subscription willingness and pricing.
- [ ] Expand neighbourhood by neighbourhood after operational fit is demonstrated.

## Success metrics
- Weekly active stores and customers.
- Orders per active store.
- Voice-command success rate.
- Speech transcription quality by language and environment.
- Median time from request to confirmed cart.
- Inventory accuracy.
- Retailer and customer repeat usage.
- Distributor fulfilment rate.
- Support incidents per active store.
- Revenue and gross margin per active retailer once monetisation begins.
