import type {
  SpeechToTextErrorCode,
  SpeechToTextProvider,
  SpeechToTextStartOptions,
} from "@/lib/speech-to-text/types";

/** Captures a short browser recording and sends it only to the local app service. */
export class LocalWhisperSpeechProvider implements SpeechToTextProvider {
  readonly id = "local-faster-whisper";
  private recorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private options: SpeechToTextStartOptions | null = null;
  private chunks: Blob[] = [];
  private controller: AbortController | null = null;
  private generation = 0;

  async start(options: SpeechToTextStartOptions): Promise<void> {
    if (this.recorder) throw new Error("Speech recognition is already active.");
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      throw new ProviderError("microphone-unavailable", "Microphone access requires HTTPS or localhost in a supported browser.", false);
    }
    if (typeof MediaRecorder === "undefined") {
      throw new ProviderError("unsupported", "This browser cannot record microphone audio. Use text input instead.", false);
    }

    this.options = options;
    const generation = ++this.generation;
    options.onEvent({ type: "state", state: "requesting-microphone" });
    options.onEvent({ type: "microphone", state: "requesting" });

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (generation !== this.generation) {
        this.stopTracks();
        return;
      }
      if (!this.stream.getAudioTracks().length) throw new ProviderError("microphone-unavailable", "No microphone input track is available.", true);
      options.onEvent({ type: "microphone", state: "active" });

      const mimeType = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"]
        .find((type) => MediaRecorder.isTypeSupported(type));
      this.chunks = [];
      const recorder = new MediaRecorder(this.stream, mimeType ? { mimeType } : undefined);
      this.recorder = recorder;
      recorder.ondataavailable = (event) => {
        if (generation === this.generation && event.data.size > 0) this.chunks.push(event.data);
      };
      recorder.onerror = () => this.fail(generation, new ProviderError("provider-error", "The browser could not capture microphone audio. Check the input device or use text input.", true));
      recorder.onstop = () => void this.transcribe(generation, recorder.mimeType || mimeType || "audio/webm");
      recorder.start(250);
      options.onEvent({ type: "state", state: "listening" });
    } catch (error) {
      if (generation !== this.generation) return;
      const providerError = error instanceof ProviderError ? error : microphoneError(error);
      options.onEvent({ type: "microphone", state: "error" });
      options.onEvent({ type: "error", error: { code: providerError.code, message: providerError.message, recoverable: providerError.recoverable } });
      this.finish(generation);
      throw providerError;
    }
  }

  stop() {
    if (!this.recorder || this.recorder.state !== "recording") return;
    this.options?.onEvent({ type: "state", state: "processing" });
    this.recorder.stop();
  }

  cancel() {
    this.generation += 1;
    this.controller?.abort();
    this.controller = null;
    const recorder = this.recorder;
    this.recorder = null;
    if (recorder) {
      recorder.ondataavailable = null;
      recorder.onerror = null;
      recorder.onstop = null;
      if (recorder.state !== "inactive") recorder.stop();
    }
    this.chunks = [];
    this.stopTracks();
    const options = this.options;
    this.options = null;
    options?.onEvent({ type: "microphone", state: "ended" });
    options?.onEvent({ type: "state", state: "stopped" });
  }

  private async transcribe(generation: number, mimeType: string) {
    if (generation !== this.generation) return;
    const options = this.options;
    const recording = new Blob(this.chunks, { type: mimeType });
    this.chunks = [];
    this.recorder = null;
    this.stopTracks();
    options?.onEvent({ type: "microphone", state: "ended" });
    if (!options || recording.size === 0) {
      this.fail(generation, new ProviderError("no-speech", "No microphone audio was captured. Check the microphone and try again.", true));
      return;
    }

    options.onEvent({ type: "state", state: "processing" });
    const form = new FormData();
    form.append("audio", recording, `voice-input.${fileExtension(mimeType)}`);
    form.append("locale", options.locale);
    this.controller = new AbortController();
    try {
      const response = await fetch("/api/speech-transcribe", {
        method: "POST",
        credentials: "same-origin",
        body: form,
        cache: "no-store",
        signal: this.controller.signal,
      });
      const payload = await response.json().catch(() => ({})) as { text?: string; error?: string; locale?: string };
      if (!response.ok) {
        const code: SpeechToTextErrorCode = response.status === 422 ? "no-speech"
          : response.status === 401 || response.status === 403 ? "service-denied"
            : response.status === 503 ? "unsupported" : "network";
        throw new ProviderError(code, payload.error ?? "Local speech transcription failed. Try again or use text input.", true);
      }
      if (generation !== this.generation) return;
      const text = payload.text?.trim();
      if (!text) throw new ProviderError("no-speech", "No speech was recognized. Speak clearly and try again, or use text input.", true);
      options.onEvent({ type: "transcript", text, final: true, language: options.language, locale: payload.locale ?? options.locale });
      this.finish(generation);
    } catch (error) {
      if (generation !== this.generation) return;
      const providerError = error instanceof ProviderError ? error
        : error instanceof DOMException && error.name === "AbortError"
          ? new ProviderError("aborted", "Speech transcription was cancelled.", true)
          : new ProviderError("network", "The local speech service could not be reached. Check that it is running and use text input if needed.", true);
      this.fail(generation, providerError);
    } finally {
      if (generation === this.generation) this.controller = null;
    }
  }

  private fail(generation: number, error: ProviderError) {
    if (generation !== this.generation) return;
    const recorder = this.recorder;
    this.recorder = null;
    if (recorder) {
      recorder.ondataavailable = null;
      recorder.onerror = null;
      recorder.onstop = null;
      if (recorder.state !== "inactive") recorder.stop();
    }
    this.options?.onEvent({ type: "error", error: { code: error.code, message: error.message, recoverable: error.recoverable } });
    this.finish(generation);
  }

  private finish(generation: number) {
    if (generation !== this.generation) return;
    this.recorder = null;
    this.controller = null;
    this.stopTracks();
    this.chunks = [];
    this.options?.onEvent({ type: "microphone", state: "ended" });
    this.options?.onEvent({ type: "state", state: "stopped" });
    this.options = null;
  }

  private stopTracks() {
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
  }
}

class ProviderError extends Error {
  constructor(readonly code: SpeechToTextErrorCode, message: string, readonly recoverable: boolean) {
    super(message);
  }
}

function microphoneError(error: unknown): ProviderError {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return new ProviderError("permission-denied", "Microphone access was denied. Allow access for this site, then try again.", true);
  if (name === "NotFoundError" || name === "DevicesNotFoundError") return new ProviderError("microphone-unavailable", "No microphone is available. Connect or enable one, or use text input.", true);
  return error instanceof ProviderError ? error : new ProviderError("microphone-unavailable", "The microphone could not be opened. Check browser settings and try again.", true);
}

function fileExtension(mimeType: string) {
  if (mimeType.includes("mp4")) return "mp4";
  if (mimeType.includes("ogg")) return "ogg";
  return "webm";
}
