import { NextRequest, NextResponse } from "next/server";
import { createSessionToken, expiredSessionCookie, readSession, sessionCookie } from "@/lib/auth/session";
import { getPool } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const session = readSession(request);
  return NextResponse.json({ user: session ? { id: session.userId, name: session.name, role: session.role } : null, demoMode: true });
}

export async function POST(request: NextRequest) {
  if (process.env.DEMO_MODE !== "true") return NextResponse.json({ error: "Demo sign-in is disabled." }, { status: 503 });
  const body = await request.json().catch(() => null) as { userId?: string } | null;
  if (!body?.userId) return NextResponse.json({ error: "Select a demo account." }, { status: 400 });

  try {
    const result = await getPool().query("SELECT id, display_name, role FROM app_users WHERE id = $1", [body.userId]);
    const user = result.rows[0] as { id: string; display_name: string; role: "customer" | "shopkeeper" | "distributor" } | undefined;
    if (!user) return NextResponse.json({ error: "That demo account was not found." }, { status: 404 });
    const token = createSessionToken({ userId: user.id, name: user.display_name, role: user.role });
    const response = NextResponse.json({ user: { id: user.id, name: user.display_name, role: user.role }, demoMode: true });
    response.headers.append("Set-Cookie", sessionCookie(token));
    return response;
  } catch (error) {
    console.error("Demo sign-in failed", error);
    return NextResponse.json({ error: "The demo database is not ready yet. Try again in a moment." }, { status: 503 });
  }
}

export async function DELETE() {
  const response = NextResponse.json({ user: null });
  response.headers.append("Set-Cookie", expiredSessionCookie());
  return response;
}
