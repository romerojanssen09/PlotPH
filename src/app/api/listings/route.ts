import { NextResponse } from "next/server";
import { requireUser } from "@/controllers/session.controller";
import { handleCreateListing, handleListApprovedListings, handleListMyListings } from "@/controllers/listing.controller";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    if (searchParams.get("mine") === "1") {
      const user = await requireUser();
      const mine = await handleListMyListings(user.userId);
      return NextResponse.json({ listings: mine });
    }
    const approved = await handleListApprovedListings();
    return NextResponse.json({ listings: approved });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Could not load listings.";
    const status = msg === "UNAUTHORIZED" ? 401 : 500;
    return NextResponse.json({ error: status === 401 ? "Please sign in first." : msg }, { status });
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const created = await handleCreateListing(user.userId, body);
    return NextResponse.json({ listing: created }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Could not save listing.";
    const status = msg === "UNAUTHORIZED" ? 401 : 400;
    return NextResponse.json({ error: status === 401 ? "Please sign in to publish land." : msg }, { status });
  }
}
