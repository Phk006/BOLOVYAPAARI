# Bolovyapaari — Product Overview

## One-line summary
Bolovyapaari is an early-stage, voice-first commerce platform concept connecting customers, neighbourhood kirana retailers and distributors through simpler ordering and replenishment workflows.

## The problem
Neighbourhood grocery commerce often depends on in-person conversations, phone calls, messaging and manual records. This can make it harder to capture orders consistently, check product availability, keep stock information current, coordinate replenishment and introduce digital workflows that feel natural to users who prefer speech or regional languages.

These are problem hypotheses to validate through direct observation and interviews. Their frequency and economic impact will vary by store.

## Users and jobs to be done

### Customer
- Find products from a local store.
- Request products using natural language or voice.
- Review quantities, prices and availability.
- Confirm an order with clear feedback.

### Kirana retailer
- Receive customer orders in one place.
- Accept, reject or fulfil orders.
- Maintain product and stock information.
- Identify products that need replenishment.

### Distributor
- Receive stock requirements from retailers.
- Manage supply requests and fulfilment status.
- Coordinate replenishment with participating stores.

## Proposed solution
A shared platform with three role-specific experiences and a common commerce data model. Voice is an interaction layer over explicit product, cart and order workflows—not a replacement for validation or confirmation.

## Initial product scope
- Customer catalogue and draft cart.
- Basic voice intents such as add item, remove item and show cart.
- Product matching against a known catalogue.
- English and Kannada as initial language targets.
- Review and confirmation before an order is placed.

## Product principles
1. Keep common actions short and understandable.
2. Confirm ambiguous products, quantities and prices.
3. Do not treat a transcript as a completed order.
4. Make language and speech failures recoverable.
5. Build retailer and distributor workflows around observed practices.

## Non-goals for the initial pilot
- Replacing every existing retailer billing or accounting system.
- Building a general-purpose conversational assistant.
- Automatically placing orders without user review.
- Claiming support for every Indian language at launch.

## Validation questions
- Which ordering and replenishment tasks consume the most time?
- How do stores currently record stock and pending orders?
- Which languages do customers and shopkeepers actually use?
- What error rate is acceptable for voice-assisted product selection?
- Would a store pay for the workflow, and what measurable value would justify it?

See [Development Status](DEVELOPMENT_STATUS.md) for what is implemented, unverified and planned.
