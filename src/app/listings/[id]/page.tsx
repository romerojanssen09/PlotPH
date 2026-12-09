import { notFound } from "next/navigation";
import { getSessionContext } from "@/controllers/session.controller";
import { handleGetListingDetail } from "@/controllers/listing.controller";
import { ListingDetailView } from "@/views/listings/ListingDetailView";

export const dynamic = "force-dynamic";

export default async function ListingDetailPage(context: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await context.params;
  const session = await getSessionContext();
  const listing = await handleGetListingDetail(id, session);

  if (!listing) {
    notFound();
  }

  return (
    <ListingDetailView
      listing={listing}
      viewerUserId={session?.userId ?? null}
    />
  );
}
