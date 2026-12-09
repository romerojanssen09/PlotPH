import { notFound, redirect } from "next/navigation";
import { getSessionContext } from "@/controllers/session.controller";
import { getListingById } from "@/models/listing.model";
import { SellLandView } from "@/views/listings/SellLandView";

export const dynamic = "force-dynamic";

export default async function EditMyListingPage(context: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSessionContext();
  if (!session) redirect("/auth");

  const { id } = await context.params;
  const listing = await getListingById(id, true);
  if (!listing || listing.ownerId !== session.userId) {
    notFound();
  }

  return <SellLandView initialListing={listing} />;
}
