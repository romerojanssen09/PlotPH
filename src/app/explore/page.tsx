import { handleListApprovedListings } from "@/controllers/listing.controller";
import { ExploreView } from "@/views/listings/ExploreView";

export const dynamic = "force-dynamic";

export const metadata = { title: "Explore land" };

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const [listings, { q }] = await Promise.all([handleListApprovedListings(), searchParams]);
  const search = (typeof q === "string" ? q : q?.[0] ?? "").trim().slice(0, 120);
  return <ExploreView key={search} listings={listings} initialSearch={search} />;
}
