import { NextResponse } from "next/server";
import { requireAdmin } from "@/controllers/session.controller";
import { handleListModerationQueue, handleModerateListing } from "@/controllers/admin.controller";

export async function GET(req: Request) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(req.url);
    const statusParam = searchParams.get("status");
    const status =
      statusParam === "pending" || statusParam === "approved" || statusParam === "rejected"
        ? statusParam
        : undefined;
    const queue = await handleListModerationQueue(status);
    return NextResponse.json({ listings: queue });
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
    const updated = await handleModerateListing(admin.userId, body);
    return NextResponse.json({ listing: updated });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Could not update listing.";
    const status = msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN" ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
