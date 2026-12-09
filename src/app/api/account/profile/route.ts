import { NextResponse } from "next/server";
import { requireUser } from "@/controllers/session.controller";
import { handleUpdateProfile } from "@/controllers/account.controller";

export async function PATCH(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const updated = await handleUpdateProfile(user.userId, body);
    return NextResponse.json({ profile: updated });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Could not update profile.";
    const status = msg === "UNAUTHORIZED" ? 401 : 400;
    return NextResponse.json({ error: status === 401 ? "Please sign in." : msg }, { status });
  }
}
