# Architecture & Data Flow

## Intended architecture

The application is designed as a web commerce platform with a separate local speech-to-text service.

| Component | Technology direction | Responsibility |
|---|---|---|
| Client and dashboards | Next.js, React, TypeScript | Customer, retailer and distributor experiences |
| Application API | Next.js API routes | Authentication, validation and commerce actions |
| Data layer | PostgreSQL | Product, cart/order and inventory records |
| Speech service | Python, FastAPI, Uvicorn | Accept audio from the application server and return transcription |
| Speech model | Faster-Whisper | Local speech-to-text inference |

This describes the intended architecture based on development work. The complete source code and deployment configuration still need to be published in this repository.

## Voice-to-cart sequence
1. Customer selects a language and starts recording.
2. Browser captures audio.
3. Browser sends recorded audio to the Next.js transcription endpoint.
4. Next.js validates the request and authenticates its server-to-server request to the speech service.
5. Python service runs Faster-Whisper and returns a transcript.
6. Next.js passes the transcript to the customer command parser.
7. Parser identifies intent and extracts product and quantity information.
8. Product matching checks the catalogue and relevant stock/price data.
9. Application updates a draft cart.
10. Customer reviews and confirms through the existing order workflow.

## Trust boundaries
- Browser must never receive the private speech-service token.
- Speech service should not be publicly exposed without explicit authentication and deployment design.
- Secrets belong in environment variables or a secret manager, never in source control.
- Logs must not include tokens or unnecessary raw audio/transcripts.
- Validate file size, media type, duration and request rate before inference.

## Reliability requirements
- A recording should result in one intentional transcription request.
- No pre-recording health request should be required to start recording.
- Timeouts and service-unavailable errors should be understandable.
- A transcription failure must not mutate the cart.
- Product ambiguity should request clarification rather than silently choosing.
- Order placement must remain behind review and confirmation.

## Deployment considerations
The current development direction uses a local Python service, with Next.js acting as the client-facing gateway. For production, decide whether inference runs on a managed compute instance, dedicated worker or private service. Evaluate latency, concurrent users, model memory, availability, data retention and cost before selecting a topology.

## Architecture decisions still to document
- Exact request/response schema and supported audio formats.
- Authentication header and token rotation procedure.
- Audio retention and deletion policy.
- Database schema and transaction boundaries.
- Order state machine and inventory reservation strategy.
- Production hosting and monitoring design.
