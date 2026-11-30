import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/lib/customer-voice-commands.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { applyCustomerVoiceCommand, parseCustomerVoiceCommand } = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

async function loadTypeScriptModule(path) {
  const sourceText = await readFile(new URL(path, import.meta.url), "utf8");
  const output = ts.transpileModule(sourceText, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(output).toString("base64")}`);
}

const voiceAssistantSource = await readFile(new URL("../src/components/voice-assistant.tsx", import.meta.url), "utf8");
const whisperProviderSource = await readFile(new URL("../src/lib/speech-to-text/providers/local-whisper.ts", import.meta.url), "utf8");
const transcriptionRouteSource = await readFile(new URL("../src/app/api/speech-transcribe/route.ts", import.meta.url), "utf8");

const catalogue = [
  { id: "milk", name: "Nandini Toned Milk", aliases: ["milk", "haalu", "ಹಾಲು"], unit: "packet", retail_price: "26.00", available: 38 },
  { id: "bread", name: "Fresh White Bread", aliases: ["bread", "toast", "ಬ್ರೆಡ್"], unit: "packet", retail_price: "38.00", available: 24 },
  { id: "rice", name: "Sona Masoori Rice", aliases: ["rice", "akki", "ಅಕ್ಕಿ"], unit: "kg", retail_price: "68.00", available: 42 },
];

test("parses English product quantity and the Kannada equivalent", () => {
  assert.deepEqual(parseCustomerVoiceCommand("Add one litre milk.", catalogue), {
    type: "add", items: [{ productId: "milk", quantity: 1 }],
  });
  assert.deepEqual(parseCustomerVoiceCommand("ಎರಡು ಕೆಜಿ ಅಕ್ಕಿ ಹಾಕಿ.", catalogue), {
    type: "add", items: [{ productId: "rice", quantity: 2 }],
  });
});

test("parses show, remove, and clear cart requests in both supported languages", () => {
  assert.equal(parseCustomerVoiceCommand("Show my cart.", catalogue).type, "show_cart");
  assert.equal(parseCustomerVoiceCommand("ನನ್ನ ಕಾರ್ಟ್ ತೋರಿಸಿ.", catalogue).type, "show_cart");
  assert.deepEqual(parseCustomerVoiceCommand("Remove milk.", catalogue), { type: "remove", productId: "milk" });
  assert.deepEqual(parseCustomerVoiceCommand("ಹಾಲು ತೆಗೆದುಹಾಕಿ.", catalogue), { type: "remove", productId: "milk" });
  assert.equal(parseCustomerVoiceCommand("Clear my cart.", catalogue).type, "clear_cart");
  assert.equal(parseCustomerVoiceCommand("ನನ್ನ ಕಾರ್ಟ್ ಖಾಲಿ ಮಾಡಿ.", catalogue).type, "clear_cart");
});

test("cart actions use catalogue prices, update only the draft, and never place an order", () => {
  const addMilk = applyCustomerVoiceCommand(parseCustomerVoiceCommand("Add one litre milk", catalogue), {}, catalogue, "en-IN");
  assert.equal(addMilk.cart.milk, 1);
  assert.match(addMilk.response, /1 packet of Nandini Toned Milk/);

  const addRice = applyCustomerVoiceCommand(parseCustomerVoiceCommand("ಎರಡು ಕೆಜಿ ಅಕ್ಕಿ ಹಾಕಿ", catalogue), addMilk.cart, catalogue, "kn-IN");
  assert.equal(addRice.cart.rice, 2);
  assert.match(addRice.response, /ಅಕ್ಕಿ/);

  const summary = applyCustomerVoiceCommand(parseCustomerVoiceCommand("Show my cart", catalogue), addRice.cart, catalogue, "en-IN");
  assert.match(summary.response, /₹162/);
  assert.deepEqual(summary.cart, { milk: 1, rice: 2 });

  const remove = applyCustomerVoiceCommand(parseCustomerVoiceCommand("ಹಾಲು ತೆಗೆದುಹಾಕಿ", catalogue), summary.cart, catalogue, "kn-IN");
  assert.deepEqual(remove.cart, { rice: 2 });
  assert.equal(applyCustomerVoiceCommand({ type: "clear_cart" }, remove.cart, catalogue, "kn-IN").response, "ನಿಮ್ಮ ಕಾರ್ಟ್ ಖಾಲಿ ಮಾಡಲಾಗಿದೆ.");
});

test("rejects stock overflow and asks for clarification instead of claiming success", () => {
  const overflow = applyCustomerVoiceCommand(
    parseCustomerVoiceCommand("Add two bread", catalogue),
    { bread: 23 },
    catalogue,
    "en-IN",
  );
  assert.equal(overflow.changed, false);
  assert.deepEqual(overflow.cart, { bread: 23 });
  assert.match(overflow.response, /Only 1 more packet/);

  assert.equal(parseCustomerVoiceCommand("Add zero milk", catalogue).type, "clarify");

  const unknown = applyCustomerVoiceCommand(
    parseCustomerVoiceCommand("Add one mystery item", catalogue), {}, catalogue, "kn-IN",
  );
  assert.equal(unknown.changed, false);
  assert.match(unknown.response, /ಕಂಡುಹಿಡಿಯಲಾಗಲಿಲ್ಲ/);
});

test("customer voice path uses Whisper and forwards its transcript to the existing command handler", async () => {
  assert.match(voiceAssistantSource, /new LocalWhisperSpeechProvider\(\)/);
  assert.doesNotMatch(voiceAssistantSource, /BrowserNativeSpeechProvider/);
  assert.match(voiceAssistantSource, /submitRef\.current\(event\.text, "voice"\)/);

  const { LocalWhisperSpeechProvider } = await loadTypeScriptModule("../src/lib/speech-to-text/providers/local-whisper.ts");
  const originalWindow = globalThis.window;
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const originalMediaRecorder = globalThis.MediaRecorder;
  const originalFetch = globalThis.fetch;
  const fetchCalls = [];
  let recorderInstance;
  const tracks = [{ stop() { this.stopped = true; } }];
  const localeCommands = {
    "en-IN": "Add one litre milk.",
    "kn-IN": "ಒಂದು ಲೀಟರ್ ಹಾಲು ಹಾಕಿ.",
  };

  class FakeMediaRecorder {
    static isTypeSupported() { return false; }
    state = "inactive";
    mimeType = "audio/webm";
    constructor() { recorderInstance = this; }
    start() { this.state = "recording"; }
    stop() {
      this.state = "inactive";
      this.ondataavailable?.({ data: new Blob(["sample audio"], { type: this.mimeType }) });
      this.onstop?.();
    }
  }

  globalThis.window = { isSecureContext: true };
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: { mediaDevices: { getUserMedia: async () => ({ getAudioTracks: () => tracks, getTracks: () => tracks }) } },
  });
  globalThis.MediaRecorder = FakeMediaRecorder;
  globalThis.fetch = async (...args) => {
    fetchCalls.push(args);
    const body = args[1].body;
    const locale = body.get("locale");
    return new Response(JSON.stringify({ text: localeCommands[locale], locale }), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  try {
    for (const locale of ["en-IN", "kn-IN"]) {
      const provider = new LocalWhisperSpeechProvider();
      const events = [];
      const recognitionPromise = provider.start({
        language: locale === "kn-IN" ? "Kannada" : "English (India)",
        locale,
        onEvent: (event) => events.push(event),
      });
      await recognitionPromise;
      assert.equal(recorderInstance.state, "recording");
      provider.stop();
      for (let attempts = 0; attempts < 20 && !events.some((event) => event.type === "transcript"); attempts += 1) {
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
      const transcript = events.find((event) => event.type === "transcript");
      assert.equal(transcript?.text, localeCommands[locale]);
      assert.equal(transcript?.locale, locale);
      const command = parseCustomerVoiceCommand(transcript.text, catalogue);
      assert.equal(command.type, "add");
      assert.equal(command.items[0].productId, "milk");
    }

    assert.equal(fetchCalls.length, 2);
    for (const [url, options] of fetchCalls) {
      assert.equal(url, "/api/speech-transcribe");
      assert.equal(options.method, "POST");
      assert.ok(options.body instanceof FormData);
    }
    assert.ok(tracks.every((track) => track.stopped));
  } finally {
    globalThis.window = originalWindow;
    if (originalNavigator) Object.defineProperty(globalThis, "navigator", originalNavigator);
    else delete globalThis.navigator;
    globalThis.MediaRecorder = originalMediaRecorder;
    globalThis.fetch = originalFetch;
  }
});

test("Next.js transcription route authenticates roles and keeps the service token server-side", () => {
  assert.match(transcriptionRouteSource, /requireRole\(request,\s*\["customer", "shopkeeper", "distributor"\]\)/);
  assert.match(transcriptionRouteSource, /Authorization:\s*`Bearer \$\{serviceToken\}`/);
  assert.match(transcriptionRouteSource, /process\.env\.SPEECH_SERVICE_TOKEN/);
  assert.match(transcriptionRouteSource, /SPEECH_SERVICE_TOKEN key not set/);
  assert.match(transcriptionRouteSource, /replace-with/);
  assert.doesNotMatch(transcriptionRouteSource, /NEXT_PUBLIC_SPEECH_SERVICE_TOKEN/);
  assert.match(whisperProviderSource, /method:\s*"POST"/);
  assert.equal((whisperProviderSource.match(/fetch\(/g) ?? []).length, 1);
});
