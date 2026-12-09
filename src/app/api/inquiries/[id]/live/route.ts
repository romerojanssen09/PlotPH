import { NextResponse } from "next/server";
import { requireUser } from "@/controllers/session.controller";
import { handleSealInquiryMessages } from "@/controllers/inquiry.controller";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const sealed = await handleSealInquiryMessages(id, user.userId);
    return NextResponse.json(sealed);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Could not connect live messages.";
    const status = msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
