"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { AudioLines, Check, Languages, Mic, Send, Square, Trash2 } from "lucide-react";
import { LocalWhisperSpeechProvider } from "@/lib/speech-to-text/providers/local-whisper";
import type { SpeechToTextEvent, SpeechToTextProvider } from "@/lib/speech-to-text/types";
import type { VoiceLocale } from "@/lib/customer-voice-commands";

export type VoiceInputSource = "voice" | "text";
export type VoiceState = "IDLE" | "LISTENING" | "PROCESSING" | "SUCCESS" | "ERROR";

type VoiceAssistantProps = {
  variant: "customer" | "compact";
  title: string;
  description: string;
  placeholder: string;
  feedback: string;
  speechNotice?: string;
  language?: VoiceLocale;
  onLanguageChange?: (language: VoiceLocale) => void;
  onClear?: () => void;
  onSubmit: (text: string, source: VoiceInputSource) => void;
};

const languageChoices: Array<{ code: VoiceLocale; label: string }> = [
  { code: "en-IN", label: "English (India)" },
  { code: "kn-IN", label: "ಕನ್ನಡ (India)" },
];

let activeOwner: symbol | null = null;

function errorForLocale(code: string, locale: VoiceLocale) {
  if (locale === "kn-IN") {
    const messages: Record<string, string> = {
      unsupported: "ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಮಾತಿನ ಗುರುತಿಸುವಿಕೆ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ಟೈಪ್ ಮಾಡಿ.",
      "permission-denied": "ಮೈಕ್ರೊಫೋನ್ ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ. ಬ್ರೌಸರ್ ಸೆಟ್ಟಿಂಗ್‌ಗಳಲ್ಲಿ ಅನುಮತಿಸಿ ಅಥವಾ ಟೈಪ್ ಮಾಡಿ.",
      "service-denied": "ಸ್ಥಳೀಯ ಮಾತಿನ ಸೇವೆ ವಿನಂತಿಯನ್ನು ನಿರಾಕರಿಸಿದೆ. ಸೇವೆಯ ಸಂರಚನೆಯನ್ನು ಪರಿಶೀಲಿಸಿ ಅಥವಾ ಟೈಪ್ ಮಾಡಿ.",
      "no-speech": "ಮಾತು ಕೇಳಿಸಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ ಅಥವಾ ಟೈಪ್ ಮಾಡಿ.",
      "microphone-unavailable": "ಮೈಕ್ರೊಫೋನ್ ಲಭ್ಯವಿಲ್ಲ. ಪರಿಶೀಲಿಸಿ ಅಥವಾ ಟೈಪ್ ಮಾಡಿ.",
      network: "ಸ್ಥಳೀಯ ಮಾತಿನ ಸೇವೆಗೆ ಸಂಪರ್ಕವಾಗಲಿಲ್ಲ. ಸೇವೆಯನ್ನು ಪ್ರಾರಂಭಿಸಿ ಅಥವಾ ಟೈಪ್ ಮಾಡಿ.",
      aborted: "ಧ್ವನಿ ನಿಲ್ಲಿಸಲಾಗಿದೆ. ಮತ್ತೆ ಪ್ರಾರಂಭಿಸಬಹುದು.",
    };
    return messages[code] ?? "ಧ್ವನಿ ಗುರುತಿಸುವಿಕೆ ವಿಫಲವಾಗಿದೆ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ ಅಥವಾ ಟೈಪ್ ಮಾಡಿ.";
  }
  const messages: Record<string, string> = {
    unsupported: "Speech recognition is not available in this browser. Please type your request.",
    "permission-denied": "Microphone access was denied. Allow it in browser settings or type your request.",
    "service-denied": "The local speech service rejected the request. Check its configuration or type your request.",
    "no-speech": "No speech was detected. Try again or type your request.",
    "microphone-unavailable": "No microphone is available. Check it or type your request.",
    network: "The local speech service could not connect. Start the service or type your request.",
    aborted: "Listening stopped. You can start again whenever you are ready.",
  };
  return messages[code] ?? "Speech recognition failed. Try again or type your request.";
}

function createSpeechProvider(): SpeechToTextProvider {
  return new LocalWhisperSpeechProvider();
}

export function VoiceAssistant({ variant, title, description, placeholder, feedback, speechNotice, language = "en-IN", onLanguageChange, onClear, onSubmit }: VoiceAssistantProps) {
  const [state, setState] = useState<VoiceState>("IDLE");
  const [transcript, setTranscript] = useState("");
  const [source, setSource] = useState<VoiceInputSource>("voice");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [compactLanguage, setCompactLanguage] = useState<VoiceLocale>("en-IN");
  const selectedLocale = variant === "customer" ? language : compactLanguage;
  const owner = useRef(Symbol("voice-assistant"));
  const providerRef = useRef<SpeechToTextProvider | null>(null);
  const finalDelivered = useRef(false);
  const errorDelivered = useRef(false);
  const mounted = useRef(false);
  const submitRef = useRef(onSubmit);

  useEffect(() => { submitRef.current = onSubmit; }, [onSubmit]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      const provider = providerRef.current;
      if (provider) {
        provider.cancel();
        release(provider);
      } else if (activeOwner === owner.current) {
        activeOwner = null;
      }
    };
  }, []);

  function release(provider: SpeechToTextProvider) {
    if (activeOwner === owner.current) {
      activeOwner = null;
    }
    if (providerRef.current === provider) providerRef.current = null;
  }

  function fail(code: string, providerMessage?: string) {
    if (errorDelivered.current) return;
    errorDelivered.current = true;
    setError(providerMessage || errorForLocale(code, selectedLocale));
    setState("ERROR");
    const provider = providerRef.current;
    if (provider) {
      provider.cancel();
      release(provider);
    }
  }

  async function startListening() {
    if (state === "LISTENING" || state === "PROCESSING") return;
    if (activeOwner) {
      setError(selectedLocale === "kn-IN" ? "ಮತ್ತೊಂದು ಧ್ವನಿ ಸಹಾಯಕ ಕೇಳುತ್ತಿದೆ. ಮೊದಲು ಅದನ್ನು ನಿಲ್ಲಿಸಿ." : "Another voice assistant is already listening. Stop it first.");
      setState("ERROR");
      return;
    }

    const provider = createSpeechProvider();
    providerRef.current = provider;
    activeOwner = owner.current;
    finalDelivered.current = false;
    errorDelivered.current = false;
    setError("");
    setTranscript("");
    setState("PROCESSING");

    const onEvent = (event: SpeechToTextEvent) => {
      if (!mounted.current || providerRef.current !== provider) return;
      if (event.type === "transcript") {
        setTranscript(event.text);
        if (event.final && !finalDelivered.current) {
          finalDelivered.current = true;
          setSource("voice");
          setState("PROCESSING");
          try {
            submitRef.current(event.text, "voice");
            setState("SUCCESS");
          } catch {
            fail("provider-error");
          }
        }
        return;
      }
      if (event.type === "error") {
        fail(event.error.code, event.error.message);
        return;
      }
      if (event.type === "state") {
        if (event.state === "listening") setState("LISTENING");
        if (event.state === "processing" && !finalDelivered.current) setState("PROCESSING");
        if (event.state === "stopped") {
          release(provider);
          if (errorDelivered.current) return;
          if (finalDelivered.current) setState("SUCCESS");
          else fail("no-speech");
        }
      }
    };

    try {
      await provider.start({
        language: selectedLocale === "kn-IN" ? "Kannada" : "English (India)",
        locale: selectedLocale,
        onEvent,
      });
    } catch (cause) {
      if (mounted.current && !errorDelivered.current) fail("provider-error", cause instanceof Error ? cause.message : undefined);
      release(provider);
    }
  }

  function stopListening() {
    if (state !== "LISTENING") return;
    setState("PROCESSING");
    providerRef.current?.stop();
  }

  function clearConversation() {
    const provider = providerRef.current;
    if (provider) {
      provider.cancel();
      release(provider);
    }
    setState("IDLE");
    setTranscript("");
    setText("");
    setError("");
    errorDelivered.current = false;
    finalDelivered.current = false;
    onClear?.();
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
  }

  function submitText(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = text.trim();
    if (!value) return;
    setTranscript(value);
    setSource("text");
    setError("");
    setText("");
    setState("PROCESSING");
    try {
      submitRef.current(value, "text");
      setState("SUCCESS");
    } catch {
      setError(errorForLocale("provider-error", selectedLocale));
      setState("ERROR");
    }
  }

  if (variant === "compact") {
    return <section className="voice-assistant voice-assistant-compact" aria-label="Business assistant input">
      <div className="voice-compact-controls">
        <label className="voice-language-control"><Languages size={13} /><span>Language</span>
          <select aria-label="Voice language" value={compactLanguage} disabled={state === "LISTENING" || state === "PROCESSING"} onChange={(event) => setCompactLanguage(event.target.value as VoiceLocale)}>
            {languageChoices.map((option) => <option key={option.code} value={option.code}>{option.label}</option>)}
          </select>
        </label>
        <button type="button" className={`voice-mic-button ${state === "LISTENING" ? "is-listening" : ""}`} disabled={state === "LISTENING" || state === "PROCESSING"} onClick={() => void startListening()} aria-label="Start business assistant voice input"><Mic size={16} /></button>
        {state === "LISTENING" && <button type="button" className="voice-stop-button" onClick={stopListening}><Square size={12} fill="currentColor" /> Stop</button>}
        <span className={`voice-state-label state-${state.toLowerCase()}`} aria-live="polite">{state === "LISTENING" ? "LISTENING" : state === "PROCESSING" ? "PROCESSING" : state === "ERROR" ? "VOICE ERROR" : "VOICE INPUT"}</span>
      </div>
      {(transcript || error) && <div className={`voice-transcript ${state === "ERROR" ? "has-error" : ""}`} aria-live="polite"><AudioLines size={15} /><div><span>{state === "ERROR" ? "VOICE INPUT STATUS" : source === "voice" ? "RECOGNIZED SPEECH" : "TYPED REQUEST"}</span><p>{error || transcript}</p></div></div>}
      <form className="voice-text-fallback" onSubmit={submitText}>
        <input aria-label="Type a request" value={text} onChange={(event) => setText(event.target.value)} placeholder={placeholder} />
        <button type="submit" aria-label="Submit typed request" disabled={!text.trim()}><Send size={15} /><span>Send</span></button>
      </form>
    </section>;
  }

  const status = state === "ERROR" ? error
    : state === "LISTENING" ? (selectedLocale === "kn-IN" ? "ಕೇಳುತ್ತಿದ್ದೇನೆ… ಈಗ ಮಾತನಾಡಿ." : "Listening… speak now.")
      : state === "PROCESSING" ? (selectedLocale === "kn-IN" ? "ಮಾತನ್ನು ಪ್ರಕ್ರಿಯೆಗೊಳಿಸಲಾಗುತ್ತಿದೆ…" : "Processing speech…")
        : state === "SUCCESS" ? (selectedLocale === "kn-IN" ? "ಮುಗಿಯಿತು" : "Done")
          : (selectedLocale === "kn-IN" ? "ಮೈಕ್ರೊಫೋನ್ ಒತ್ತಿ ಮಾತನಾಡಿ ಅಥವಾ ಟೈಪ್ ಮಾಡಿ." : "Tap the microphone to speak, or type your request.");

  return (
    <section className="voice-assistant voice-assistant-customer" aria-label="Customer voice assistant">
      <div className="voice-assistant-main">
        <div className="voice-assistant-copy">
          <span className="voice-assistant-eyebrow"><span className="live-spark" /> BILINGUAL VOICE SHOPPING</span>
          <h2>{title}</h2>
          <p>{description}</p>
          <label className="voice-language-control"><Languages size={15} /><span>Voice language</span>
            <select aria-label="Voice language" value={language} disabled={state === "LISTENING" || state === "PROCESSING"}
            onChange={(event) => onLanguageChange?.(event.target.value as VoiceLocale)}>
              {languageChoices.map((option) => <option key={option.code} value={option.code}>{option.label}</option>)}
            </select>
          </label>
        </div>
        <div className="voice-assistant-controls">
          <div className={`voice-mic-orbit ${state === "LISTENING" ? "is-listening" : ""}`}>
            <span />
            <button type="button" className={`voice-mic-button ${state === "LISTENING" ? "is-listening" : ""}`}
              aria-label={state === "LISTENING" ? "Listening" : "Start microphone"}
              disabled={state === "LISTENING" || state === "PROCESSING"} onClick={() => void startListening()}>
              <Mic size={24} />
            </button>
          </div>
          {state === "LISTENING" && <button type="button" className="voice-stop-button" onClick={stopListening}><Square size={13} fill="currentColor" /> Stop</button>}
          <span className={`voice-state-label state-${state.toLowerCase()}`} aria-live="polite">
            {state === "LISTENING" ? "LISTENING" : state === "PROCESSING" ? "PROCESSING" : state === "SUCCESS" ? "READY" : state === "ERROR" ? "VOICE ERROR" : "READY TO LISTEN"}
          </span>
          <div className={`voice-waveform ${state === "LISTENING" ? "is-listening" : ""}`} aria-hidden="true">
            {Array.from({ length: 17 }, (_, index) => <i key={index} style={{ "--wave-index": index } as React.CSSProperties} />)}
          </div>
        </div>
      </div>

      <div className={`voice-transcript ${state === "ERROR" ? "has-error" : ""}`} aria-live="polite">
        <AudioLines size={17} />
        <div><span>{state === "ERROR" ? "VOICE INPUT STATUS" : transcript ? source === "voice" ? "RECOGNIZED SPEECH" : "TYPED REQUEST" : "MICROPHONE STATUS"}</span>
          <p>{transcript || status}</p>
        </div>
        {state === "SUCCESS" && <Check size={16} className="voice-success-icon" aria-label="Request processed" />}
      </div>

      {feedback && <div className="voice-response" aria-live="polite"><span>ASSISTANT RESPONSE</span><p>{feedback}</p></div>}
      {speechNotice && <p className="voice-speech-notice" role="status">{speechNotice}</p>}

      <form className="voice-text-fallback" onSubmit={submitText}>
        <input aria-label="Type a request" value={text} onChange={(event) => setText(event.target.value)} placeholder={placeholder} />
        <button type="submit" aria-label="Submit typed request" disabled={!text.trim()}><Send size={15} /><span>Send</span></button>
      </form>
      <button type="button" className="voice-clear-button" onClick={clearConversation}><Trash2 size={13} /> Clear conversation</button>
    </section>
  );
}
