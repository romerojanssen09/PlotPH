import { NextResponse } from "next/server";
import { getSessionContext } from "@/controllers/session.controller";

export async function GET() {
  try {
    const session = await getSessionContext();
    return NextResponse.json({ user: session });
  } catch {
    return NextResponse.json({ user: null });
  }
}
