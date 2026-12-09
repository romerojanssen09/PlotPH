import { NextResponse } from "next/server";
import { requireAdmin } from "@/controllers/session.controller";
import {
  handleListDeletionRequests,
  handleProcessDeletionRequest,
} from "@/controllers/admin.controller";

export async function GET() {
  try {
    await requireAdmin();
    const requests = await handleListDeletionRequests();
    return NextResponse.json({ requests });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Access denied.";
    const status = msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN" ? 403 : 400;
    return NextResponse.json({ error: msg === "FORBIDDEN" ? "Admin access required." : msg }, { status });
  }
}

export async function POST(req: Request) {
  try {
    const admin = await requireAdmin();
    const body = await req.json();
    const updated = await handleProcessDeletionRequest(admin.userId, body);
    return NextResponse.json({ request: updated });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Could not process request.";
    const status = msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN" ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
