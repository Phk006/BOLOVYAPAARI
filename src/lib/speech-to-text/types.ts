/** Provider-neutral contract for realtime speech input. */
export type SpeechToTextState = "idle" | "requesting-microphone" | "listening" | "processing" | "stopped";

export type SpeechToTextErrorCode =
  | "unsupported"
  | "permission-denied"
  | "microphone-unavailable"
  | "no-speech"
  | "network"
  | "service-denied"
  | "aborted"
  | "provider-error";

export type SpeechToTextEvent =
  | { type: "state"; state: SpeechToTextState }
  | { type: "microphone"; state: "requesting" | "active" | "ended" | "error" }
  | { type: "transcript"; text: string; final: boolean; language: string; locale: string }
  | { type: "error"; error: { code: SpeechToTextErrorCode; message: string; recoverable: boolean } };

export type SpeechToTextStartOptions = {
  /** Human-readable name, such as English or Kannada. */
  language: string;
  /** Exact provider locale, such as en-IN or kn-IN. Providers must not silently substitute another locale. */
  locale: string;
  onEvent: (event: SpeechToTextEvent) => void;
};

/**
 * The active provider owns transport and capture details; callers receive typed
 * events and deliver transcripts to the existing app handler.
 */
export interface SpeechToTextProvider {
  readonly id: string;
  start(options: SpeechToTextStartOptions): Promise<void>;
  stop(): void;
  cancel(): void;
}
