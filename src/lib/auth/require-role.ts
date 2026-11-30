import type { NextRequest } from "next/server";
import { readSession, type Role } from "@/lib/auth/session";

export function requireRole(request: NextRequest, roles: Role[]) {
  const session = readSession(request);
  if (!session) return { session: null, response: Response.json({ error: "Choose a demo role to continue." }, { status: 401 }) };
  if (!roles.includes(session.role)) return { session: null, response: Response.json({ error: "This action is not available to your role." }, { status: 403 }) };
  return { session, response: null };
}
