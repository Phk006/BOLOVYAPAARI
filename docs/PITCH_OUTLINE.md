# Bolovyapaari pitch outline

## 1. Problem

- Neighbourhood grocery commerce still relies on fragmented calls, chats and manual stock updates.
- Customers may not know what a nearby shop has available.
- Kirana stores can struggle to coordinate replenishment with wholesalers.

## 2. Solution

- A voice-first interface for customers, shopkeepers and distributors.
- One shared catalogue and inventory model connects retail orders to wholesale replenishment.
- Quantity changes remain proposals until the shopkeeper approves them.

## 3. Users and value

- **Customers:** request everyday items naturally and see a clear, confirmable basket.
- **Kirana shopkeepers:** manage incoming orders, inventory and supplier requests in one place.
- **Distributors:** see retailer demand, confirm stock, propose quantities and track dispatch.

## 4. Prototype and dependencies

- Next.js, React, TypeScript, PostgreSQL and Docker Compose.
- The evaluator can run the local demo without hosted services or API keys.
- Browser speech capabilities vary; text and catalogue input remain available.
- Hosted Supabase Auth/Realtime, live AI, payments and delivery integrations require later implementation and configuration.

## 5. Launch plan

- Validate the order and replenishment flow with a small group of Bengaluru kirana stores and distributors.
- Start with a focused local catalogue and Kannada-English voice support.
- Add account onboarding, operational monitoring and hosted database/auth once the workflow is validated.
- Measure successful order completion, stock accuracy and replenishment turnaround before expanding locations.
