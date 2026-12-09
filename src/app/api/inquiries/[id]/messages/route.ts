import { NextResponse } from "next/server";
import { requireUser } from "@/controllers/session.controller";
import { handleGetInquiryThread, handleSendMessage } from "@/controllers/inquiry.controller";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const thread = await handleGetInquiryThread(id, user.userId);
    if (!thread) {
      return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    }
    return NextResponse.json(thread);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Could not load conversation.";
    return NextResponse.json({ error: msg === "UNAUTHORIZED" ? "Please sign in." : msg }, { status: msg === "UNAUTHORIZED" ? 401 : 400 });
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const body = await req.json();
    const sent = await handleSendMessage(id, user.userId, body);
    return NextResponse.json({ kind: "committed", id: sent.id, txid: sent.txid });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Could not send message.";
    const status = msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN" ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
