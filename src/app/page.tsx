import { getSessionContext } from "@/controllers/session.controller";
import { handleListApprovedListings } from "@/controllers/listing.controller";
import { LandingView } from "@/views/landing/LandingView";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [listings, session] = await Promise.all([
    handleListApprovedListings(),
    getSessionContext().catch(() => null),
  ]);

  return <LandingView listings={listings} isSignedIn={Boolean(session)} />;
}
