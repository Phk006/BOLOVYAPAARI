from __future__ import annotations

import logging
import os
import secrets
from contextlib import asynccontextmanager
from io import BytesIO
from threading import Lock
from typing import Annotated

from fastapi import FastAPI, File, Form, Header, HTTPException, Request, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from faster_whisper import WhisperModel

logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"))
logger = logging.getLogger("bolovyapaari.speech")

MAX_AUDIO_BYTES = 15 * 1024 * 1024
SUPPORTED_LOCALES = {
    "en-IN": "en",
    "kn-IN": "kn",
    "hi-IN": "hi",
    "ta-IN": "ta",
    "te-IN": "te",
    "ml-IN": "ml",
}
SERVICE_TOKEN = os.getenv("SPEECH_SERVICE_TOKEN", "").strip()
MODEL_NAME = os.getenv("WHISPER_MODEL", "small")
MODEL_DEVICE = os.getenv("WHISPER_DEVICE", "cpu").lower()
MODEL_COMPUTE_TYPE = os.getenv("WHISPER_COMPUTE_TYPE", "int8")
MODEL_CACHE = os.getenv("WHISPER_DOWNLOAD_ROOT", "../.models/faster-whisper")

model: WhisperModel | None = None
model_status = "initializing"
model_failure: str | None = None
transcription_lock = Lock()
selected_device = MODEL_DEVICE
selected_compute_type = MODEL_COMPUTE_TYPE


@asynccontextmanager
async def lifespan(_app: FastAPI):
    global model, model_status, model_failure, selected_device, selected_compute_type
    if len(SERVICE_TOKEN) < 32 or SERVICE_TOKEN.lower().startswith(("change-me", "replace-me", "replace-with", "placeholder", "your-", "example")):
        logger.error("Speech service token is missing or is a placeholder; refusing to start without authentication.")
        raise RuntimeError("Set a private, non-empty SPEECH_SERVICE_TOKEN in the project .env file before starting the speech service.")
    selected_device = MODEL_DEVICE
    selected_compute_type = MODEL_COMPUTE_TYPE
    if MODEL_DEVICE == "auto":
        try:
            import ctranslate2

            selected_device = "cuda" if ctranslate2.get_cuda_device_count() > 0 else "cpu"
        except RuntimeError:
            selected_device = "cpu"
        selected_compute_type = MODEL_COMPUTE_TYPE if MODEL_COMPUTE_TYPE != "auto" else ("float16" if selected_device == "cuda" else "int8")
    elif MODEL_DEVICE == "cpu" and MODEL_COMPUTE_TYPE == "auto":
        selected_compute_type = "int8"
    elif MODEL_DEVICE == "cuda" and MODEL_COMPUTE_TYPE == "auto":
        selected_compute_type = "float16"

    model_status = "initializing"
    model_failure = None
    logger.info("Loading local speech model '%s' on %s (%s). First start downloads the model once.", MODEL_NAME, selected_device, selected_compute_type)
    try:
        model = WhisperModel(
            MODEL_NAME,
            device=selected_device,
            compute_type=selected_compute_type,
            download_root=MODEL_CACHE,
        )
        model_status = "ready"
    except Exception:
        model_status = "unavailable"
        model_failure = "Whisper could not load the configured model. Check the startup log and model settings."
        logger.exception("Local Whisper model could not start; audio was not accepted.")
    else:
        logger.info("Local speech model is ready.")
    try:
        yield
    finally:
        model = None
        model_status = "stopped"


app = FastAPI(title="Bolovyapaari Local Speech Service", version="1.0.0", lifespan=lifespan)


@app.exception_handler(HTTPException)
async def http_error_response(_request: Request, exc: HTTPException):
    return JSONResponse(status_code=exc.status_code, headers=exc.headers, content={
        "error": str(exc.detail),
        "code": f"http_{exc.status_code}",
    })


@app.exception_handler(RequestValidationError)
async def validation_error_response(_request: Request, _exc: RequestValidationError):
    return JSONResponse(status_code=422, content={
        "error": "Audio and a supported locale are required.",
        "code": "invalid_request",
    })


def require_service_token(authorization: str | None) -> None:
    supplied = authorization.removeprefix("Bearer ") if authorization else ""
    if not secrets.compare_digest(supplied, SERVICE_TOKEN):
        logger.warning("Rejected speech-service request: invalid or missing bearer token.")
        raise HTTPException(status_code=401, detail="Speech service authorization failed.")


@app.get("/health")
async def health(authorization: Annotated[str | None, Header()] = None):
    require_service_token(authorization)
    payload = {
        "ready": model_status == "ready" and model is not None,
        "status": model_status,
        "model": MODEL_NAME,
        "device": selected_device,
        "computeType": selected_compute_type,
    }
    if not payload["ready"]:
        raise HTTPException(status_code=503, detail=model_failure or f"Local Whisper is {model_status}.")
    return payload


@app.post("/transcribe")
async def transcribe(
    audio: Annotated[UploadFile, File()],
    locale: Annotated[str, Form()],
    authorization: Annotated[str | None, Header()] = None,
):
    require_service_token(authorization)
    if model is None or model_status != "ready":
        raise HTTPException(status_code=503, detail=model_failure or f"Local Whisper is {model_status}.")
    whisper_language = SUPPORTED_LOCALES.get(locale)
    if whisper_language is None:
        raise HTTPException(status_code=400, detail="Choose a supported Indian language locale.")

    try:
        contents = await audio.read(MAX_AUDIO_BYTES + 1)
        if not contents:
            raise HTTPException(status_code=422, detail="No speech audio was captured.")
        if len(contents) > MAX_AUDIO_BYTES:
            raise HTTPException(status_code=413, detail="Recording is too large. Keep voice requests under 15 MB.")
        audio_buffer = BytesIO(contents)
        del contents
        text = await run_in_threadpool(transcribe_file, audio_buffer, whisper_language)
        if not text:
            raise HTTPException(status_code=422, detail="No speech was recognized. Speak clearly and try again.")
        return {"text": text, "locale": locale}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Local Whisper transcription failed for locale %s.", locale)
        raise HTTPException(status_code=503, detail="Local speech transcription failed. Check the microphone recording and try again.") from None
    finally:
        await audio.close()


def transcribe_file(audio: BytesIO, language: str) -> str:
    if model is None:
        raise RuntimeError("Local Whisper is not ready.")
    # Model inference is serialized for predictable GPU memory use on the 8 GiB demo GPU.
    with transcription_lock:
        segments, _info = model.transcribe(
            audio,
            language=language,
            task="transcribe",
            beam_size=5,
            vad_filter=False,
            condition_on_previous_text=False,
        )
        return " ".join(segment.text.strip() for segment in segments if segment.text.strip()).strip()
