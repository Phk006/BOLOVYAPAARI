# Local Whisper speech-to-text

## Request flow

The customer and business assistants use the existing `LocalWhisperSpeechProvider` only. The browser records a short audio clip, and sends one multipart `POST /api/speech-transcribe` when recording stops. The Next.js route validates the signed Bolovyapaari role session, checks the configured local service URL, and forwards the audio to FastAPI with a server-side bearer token. The token is never sent to browser code. The response transcript reaches the existing role handler; customer voice commands continue through the current catalogue matcher and cart logic.

There is no pre-recording health request and no automatic switch to another speech provider. Python `/health` is available for deliberate diagnostics; it does not run when the microphone button is clicked.

## Defaults

| Setting | Default |
| --- | --- |
| Python | 3.11 or newer; 3.11 and 3.12 supported |
| Model | `small` multilingual faster-whisper |
| Device | CPU |
| Compute type | INT8 |
| Service bind | `127.0.0.1` |
| Service port | `8001` |
| Customer locales | `en-IN`, `kn-IN` |

The first start downloads the model into `.models/faster-whisper`; later starts reuse the cache. The default installation does not require CUDA or a GPU. Model download requires internet access once. Inference runs locally.

## Windows setup

1. Install Python 3.11 or 3.12 from [python.org](https://www.python.org/downloads/windows/). Enable the Python Launcher during setup if offered. The startup script also checks registered python.org installations and ignores WindowsApps execution aliases.
2. Open PowerShell in the Bolovyapaari project root. The project `.env` needs a private `SPEECH_SERVICE_TOKEN` of at least 32 characters. It must match the server-side token used by the Next.js app. Never put it in a `NEXT_PUBLIC_*` variable or print it in diagnostics.
3. Run the one-command service setup and startup:

   ```powershell
   .\scripts\start-speech-service.ps1
   ```

   The script selects a real Python 3.11+ interpreter, creates or reuses `speech-service/.venv`, upgrades pip, installs the pinned requirements, and starts Uvicorn at `http://127.0.0.1:8001`. The first run downloads the model. Keep the window open.
4. In another PowerShell window, start Next.js:

   ```powershell
   npm run dev
   ```

5. Open `http://localhost:3000`, sign in as a customer, select English or Kannada, and use the microphone. The transcript goes through the existing command parser. Typed commands remain available.

To run the service from a containerized Next.js app, bind it to a host-reachable interface explicitly, for example `.\scripts\start-speech-service.ps1 -BindAddress 0.0.0.0`. This exposes the token-protected service beyond loopback; use only on a trusted local network and keep the host firewall enabled. Docker Compose already points the app at `host.docker.internal:8001`; host and container must use the same private token.

The script can accept an optional host and port without changing the default:

```powershell
.\scripts\start-speech-service.ps1 -BindAddress 127.0.0.1 -Port 8001
```

## API and errors

- `GET /health` requires `Authorization: Bearer <token>` and returns readiness, model, device and compute type. It reports model initialization failure as HTTP 503 with a safe JSON error.
- `POST /transcribe` requires the same authorization, an audio file and a supported locale. Success returns `{ "text": "...", "locale": "en-IN" }` or the selected locale. Unsupported locale, empty audio, oversized recordings, missing model and invalid authorization return structured JSON errors.
- The Next.js `POST /api/speech-transcribe` keeps customer/business role authorization and forwards the service credential server-side only.

The service maps `en-IN` to Whisper English and `kn-IN` to Whisper Kannada, without automatic locale substitution. English and Kannada unit tests use mocked model output; they do not prove recognition accuracy. Verify actual transcription with real microphone recordings on the target Windows machine.

## Tests

After installing the service requirements, install test-only dependencies and run the Python service tests:

```powershell
speech-service\.venv\Scripts\python.exe -m pip install -r speech-service\requirements-test.txt
speech-service\.venv\Scripts\python.exe -m pytest speech-service\tests -q
```

The tests cover service lifespan/model readiness, health authorization, upload validation, English and Kannada locale mapping and JSON responses. Model initialization and transcription are mocked in tests; tests do not download the model or claim a real audio transcription passed.

Run the Next.js customer voice and cart tests with:

```powershell
npm run test:voice
```
