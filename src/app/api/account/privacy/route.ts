import { NextResponse } from "next/server";
import { requireUser } from "@/controllers/session.controller";
import {
  handleCancelDeletionRequest,
  handleExportAccountData,
  handleGetDeletionStatus,
  handleRequestDeletion,
} from "@/controllers/account.controller";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const { searchParams } = new URL(req.url);
    if (searchParams.get("status") === "1") {
      const request = await handleGetDeletionStatus(user.userId);
      return NextResponse.json({ deletionRequest: request });
    }
    const data = await handleExportAccountData(user.userId);
    return NextResponse.json(data, {
      headers: {
        "Content-Disposition": 'attachment; filename="plotph-my-data.json"',
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Could not load privacy settings.";
    return NextResponse.json({ error: msg === "UNAUTHORIZED" ? "Please sign in." : msg }, { status: 401 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json().catch(() => ({}));
    const created = await handleRequestDeletion(user, body);
    return NextResponse.json({ deletionRequest: created }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Could not submit deletion request.";
    return NextResponse.json({ error: msg === "UNAUTHORIZED" ? "Please sign in." : msg }, { status: 400 });
  }
}

export async function DELETE() {
  try {
    const user = await requireUser();
    const result = await handleCancelDeletionRequest(user.userId);
    return NextResponse.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Could not cancel request.";
    return NextResponse.json({ error: msg === "UNAUTHORIZED" ? "Please sign in." : msg }, { status: 400 });
  }
}
