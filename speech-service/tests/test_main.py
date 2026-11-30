import asyncio
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import main  # noqa: E402


TEST_TOKEN = "unit-test-speech-token-for-automated-tests-only"


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setattr(main, "SERVICE_TOKEN", TEST_TOKEN)
    monkeypatch.setattr(main, "model", object())
    monkeypatch.setattr(main, "model_status", "ready")
    monkeypatch.setattr(main, "model_failure", None)
    monkeypatch.setattr(main, "MODEL_NAME", "small")
    monkeypatch.setattr(main, "selected_device", "cpu")
    monkeypatch.setattr(main, "selected_compute_type", "int8")
    monkeypatch.setattr(main, "transcribe_file", lambda _audio, language: {
        "en": "Add one litre milk.",
        "kn": "ಒಂದು ಲೀಟರ್ ಹಾಲು ಹಾಕಿ.",
    }[language])
    # No context manager: tests don't invoke the real model-loading lifespan.
    return TestClient(main.app)


def test_lifespan_initializes_model_and_reports_ready(monkeypatch):
    monkeypatch.setattr(main, "SERVICE_TOKEN", TEST_TOKEN)
    monkeypatch.setattr(main, "MODEL_DEVICE", "cpu")
    monkeypatch.setattr(main, "MODEL_COMPUTE_TYPE", "int8")
    monkeypatch.setattr(main, "WhisperModel", lambda *_args, **_kwargs: object())

    async def run_lifespan():
        async with main.app.router.lifespan_context(main.app):
            assert main.model_status == "ready"
            assert main.model is not None
            response = TestClient(main.app).get("/health", headers={"Authorization": f"Bearer {TEST_TOKEN}"})
            assert response.status_code == 200
            assert response.json()["device"] == "cpu"

    asyncio.run(run_lifespan())


def test_lifespan_rejects_example_token_without_starting(monkeypatch):
    monkeypatch.setattr(main, "SERVICE_TOKEN", "replace-with-a-private-random-token-before-using-whisper")

    async def run_lifespan():
        with pytest.raises(RuntimeError, match="SPEECH_SERVICE_TOKEN"):
            async with main.app.router.lifespan_context(main.app):
                pass

    asyncio.run(run_lifespan())


def test_health_requires_authentication(client):
    response = client.get("/health")
    assert response.status_code == 401
    assert response.json() == {
        "error": "Speech service authorization failed.",
        "code": "http_401",
    }


def test_health_reports_model_status(client):
    response = client.get("/health", headers={"Authorization": f"Bearer {TEST_TOKEN}"})
    assert response.status_code == 200
    assert response.json() == {
        "ready": True,
        "status": "ready",
        "model": "small",
        "device": "cpu",
        "computeType": "int8",
    }


@pytest.mark.parametrize(
    ("locale", "language", "expected"),
    [
        ("en-IN", "en", "Add one litre milk."),
        ("kn-IN", "kn", "ಒಂದು ಲೀಟರ್ ಹಾಲು ಹಾಕಿ."),
    ],
)
def test_audio_upload_transcribes_supported_locales(client, monkeypatch, locale, language, expected):
    seen_languages = []
    monkeypatch.setattr(main, "transcribe_file", lambda _audio, selected: seen_languages.append(selected) or expected)
    response = client.post(
        "/transcribe",
        headers={"Authorization": f"Bearer {TEST_TOKEN}"},
        data={"locale": locale},
        files={"audio": ("sample.webm", b"test audio payload", "audio/webm")},
    )
    assert response.status_code == 200
    assert response.json() == {"text": expected, "locale": locale}
    assert seen_languages == [language]


def test_audio_upload_requires_authentication(client):
    response = client.post(
        "/transcribe",
        data={"locale": "en-IN"},
        files={"audio": ("sample.webm", b"test audio payload", "audio/webm")},
    )
    assert response.status_code == 401


def test_audio_upload_rejects_unsupported_locale(client):
    response = client.post(
        "/transcribe",
        headers={"Authorization": f"Bearer {TEST_TOKEN}"},
        data={"locale": "xx-XX"},
        files={"audio": ("sample.webm", b"test audio payload", "audio/webm")},
    )
    assert response.status_code == 400
    assert response.json()["code"] == "http_400"


def test_audio_upload_rejects_empty_audio(client):
    response = client.post(
        "/transcribe",
        headers={"Authorization": f"Bearer {TEST_TOKEN}"},
        data={"locale": "en-IN"},
        files={"audio": ("sample.webm", b"", "audio/webm")},
    )
    assert response.status_code == 422


def test_transcription_reports_service_unavailable(client, monkeypatch):
    monkeypatch.setattr(main, "model", None)
    monkeypatch.setattr(main, "model_status", "unavailable")
    response = client.post(
        "/transcribe",
        headers={"Authorization": f"Bearer {TEST_TOKEN}"},
        data={"locale": "en-IN"},
        files={"audio": ("sample.webm", b"test audio payload", "audio/webm")},
    )
    assert response.status_code == 503
    assert response.json()["code"] == "http_503"
