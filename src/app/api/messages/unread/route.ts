import { NextResponse } from "next/server";
import { getSessionContext } from "@/controllers/session.controller";
import { getUnreadInquiryCount } from "@/models/inquiry.model";

export async function GET() {
  try {
    const session = await getSessionContext();
    if (!session) {
      return NextResponse.json({ unreadCount: 0 });
    }
    const unreadCount = await getUnreadInquiryCount(session.userId);
    return NextResponse.json({ unreadCount });
  } catch {
    return NextResponse.json({ unreadCount: 0 });
  }
}
