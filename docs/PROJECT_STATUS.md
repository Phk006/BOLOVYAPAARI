# Prototype status and next fixes

This page separates the flows present in the local prototype from work that would be needed before real shops or customers use it.

## Available in the local demo

- Customer, shopkeeper and distributor role views backed by shared PostgreSQL data.
- Catalogue search and categories, database prices and store inventory availability.
- Cart review and explicit customer order confirmation.
- Shop acceptance, inventory decrement, distributor quantity proposals, shop approval, dispatch and receipt.
- Typed customer commands and optional local Whisper transcription.
- English and Kannada command paths; speech recognition quality depends on the configured Whisper model and microphone audio.
- Docker startup with local defaults and no API keys.

## Fix or implement before a production launch

1. Replace demo account selection with real identity, account recovery and store membership management.
2. Provision a hosted database, backups, migrations, monitoring and a tested recovery procedure.
3. Configure and operate the speech service separately, including model warm-up, resource limits, health monitoring and privacy/retention policy. The app remains usable without it through typed input and catalogue controls.
4. Add production security review, rate limits, audit retention, CSRF/session hardening and operational alerting.
5. Integrate and test payment, delivery and notification providers only after their operational contracts are selected.
6. Validate Kannada and English voice command quality with target users and supported devices; keep typed input available where microphone recognition is unavailable.
7. Add browser end-to-end and accessibility coverage across narrow/mobile and desktop layouts.

## Explicit prototype limitations

- The built-in sample login is for demonstration and is not a production authentication system.
- The seeded PostgreSQL data is local demo data; it is not synchronized with real stores.
- Payments, real delivery dispatch, customer onboarding and hosted Supabase services are not implemented.
- Whisper is an optional local service and requires a private token plus its model setup; it is not needed for the app's main screen.
- Speech output depends on browser and operating-system voices. The app displays text if speech playback is unavailable.

Do not put real API keys, tokens, customer data or production database credentials in this repository. Use deployment secret management for any future integration.
