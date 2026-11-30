import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/require-role";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const maxAudioBytes = 15 * 1024 * 1024;
const serviceUrl = process.env.SPEECH_SERVICE_URL?.trim() || "http://127.0.0.1:8001";
const serviceToken = process.env.SPEECH_SERVICE_TOKEN?.trim() || "";
const serviceTokenConfigured = serviceToken.length >= 32 && !/^(replace-with|your-|example|change-me|placeholder)/i.test(serviceToken);
const noStore = { "Cache-Control": "no-store, max-age=0" };
const localSpeechHosts = new Set(["localhost", "127.0.0.1", "host.docker.internal"]);

function localEndpoint(path: string) {
  const url = new URL(serviceUrl);
  if (url.protocol !== "http:" || !localSpeechHosts.has(url.hostname)) return null;
  return new URL(path, url.origin).toString();
}

export async function GET(request: NextRequest) {
  const auth = requireRole(request, ["customer", "shopkeeper", "distributor"]);
  if (auth.response) return auth.response;
  if (!serviceTokenConfigured) return NextResponse.json({ ready: false, error: "SPEECH_SERVICE_TOKEN key not set. Configure a private local token to enable Whisper." }, { status: 503, headers: noStore });
  const endpoint = localEndpoint("/health");
  if (!endpoint) return NextResponse.json({ ready: false, error: "Speech service URL must point to this computer. Audio is sent only to the local Whisper service." }, { status: 503, headers: noStore });
  try {
    const response = await fetch(endpoint, {
      headers: { Authorization: `Bearer ${serviceToken}` },
      cache: "no-store",
      signal: AbortSignal.timeout(2500),
    });
    const health = await response.json().catch(() => ({})) as { ready?: boolean; model?: string; device?: string; computeType?: string };
    if (!response.ok || !health.ready) {
      return NextResponse.json({ ready: false, error: "Local Whisper is still starting. Check the speech service window and try again." }, { status: 503, headers: noStore });
    }
    return NextResponse.json({ ready: true, model: health.model, device: health.device, computeType: health.computeType }, { headers: noStore });
  } catch {
    return NextResponse.json({ ready: false, error: "Local Whisper is not running. Start the speech service or use text input." }, { status: 503, headers: noStore });
  }
}

export async function POST(request: NextRequest) {
  const auth = requireRole(request, ["customer", "shopkeeper", "distributor"]);
  if (auth.response) return auth.response;
  if (!serviceTokenConfigured) return NextResponse.json({ error: "SPEECH_SERVICE_TOKEN key not set. Configure a private local token to enable Whisper." }, { status: 503, headers: noStore });
  const endpoint = localEndpoint("/transcribe");
  if (!endpoint) return NextResponse.json({ error: "Speech service URL must point to this computer. Audio is sent only to the local Whisper service." }, { status: 503, headers: noStore });

  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) {
    return NextResponse.json({ error: "Speech request origin was rejected." }, { status: 403, headers: noStore });
  }
  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (declaredLength > maxAudioBytes + 64 * 1024) {
    return NextResponse.json({ error: "Recording is too large. Keep voice requests under 15 MB." }, { status: 413, headers: noStore });
  }

  let audio: File;
  let locale: string;
  try {
    const form = await request.formData();
    const candidate = form.get("audio");
    const selectedLocale = form.get("locale");
    if (!(candidate instanceof File) || typeof selectedLocale !== "string") {
      return NextResponse.json({ error: "A microphone recording and selected language are required." }, { status: 400, headers: noStore });
    }
    audio = candidate;
    locale = selectedLocale;
  } catch {
    return NextResponse.json({ error: "The microphone recording could not be read." }, { status: 400, headers: noStore });
  }
  if (audio.size === 0) return NextResponse.json({ error: "No speech audio was captured. Try again or use text input." }, { status: 422, headers: noStore });
  if (audio.size > maxAudioBytes) return NextResponse.json({ error: "Recording is too large. Keep voice requests under 15 MB." }, { status: 413, headers: noStore });

  const body = new FormData();
  body.set("audio", audio, audio.name || "voice-input.webm");
  body.set("locale", locale);
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { Authorization: `Bearer ${serviceToken}` },
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(180_000),
    });
    const payload = await response.json().catch(() => ({})) as { text?: string; locale?: string; error?: string; detail?: string };
    const { detail, ...result } = payload;
    return NextResponse.json({ ...result, ...(detail ? { error: detail } : {}) }, { status: response.status, headers: noStore });
  } catch {
    return NextResponse.json({ error: "The local Whisper service could not finish transcription. Start it again or use text input." }, { status: 503, headers: noStore });
  }
}
