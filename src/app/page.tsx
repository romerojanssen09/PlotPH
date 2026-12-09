import { getSessionContext } from "@/controllers/session.controller";
import { handleListApprovedListings } from "@/controllers/listing.controller";
import { LandingView } from "@/views/landing/LandingView";
import { JsonLd } from "./JsonLd";

export const dynamic = "force-dynamic";
export const metadata = { alternates: { canonical: "/" } };

export default async function HomePage() {
  const [listings, session] = await Promise.all([
    handleListApprovedListings(),
    getSessionContext().catch(() => null),
  ]);

  return (
    <>
      <JsonLd />
      <LandingView listings={listings} isSignedIn={Boolean(session)} />
    </>
  );
}
