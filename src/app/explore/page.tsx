import { handleListApprovedListings } from "@/controllers/listing.controller";
import { ExploreView } from "@/views/listings/ExploreView";

export const dynamic = "force-dynamic";

export default async function ExplorePage() {
  const listings = await handleListApprovedListings();
  return <ExploreView listings={listings} />;
}
