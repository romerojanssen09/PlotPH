import { NextResponse } from "next/server";
import { requireUser } from "@/controllers/session.controller";
import { handleCreateInquiry, handleListMyInquiries } from "@/controllers/inquiry.controller";

export async function GET() {
  try {
    const user = await requireUser();
    const list = await handleListMyInquiries(user.userId);
    return NextResponse.json({ inquiries: list });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Could not load messages.";
    const status = msg === "UNAUTHORIZED" ? 401 : 500;
    return NextResponse.json({ error: status === 401 ? "Please sign in to view messages." : msg }, { status });
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const created = await handleCreateInquiry(user.userId, body);
    return NextResponse.json({ inquiry: created }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Could not send inquiry.";
    const status = msg === "UNAUTHORIZED" ? 401 : 400;
    return NextResponse.json({ error: status === 401 ? "Please sign in to send an inquiry." : msg }, { status });
  }
}
