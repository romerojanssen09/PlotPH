import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionContext } from "@/controllers/session.controller";
import { handleListMyListings } from "@/controllers/listing.controller";
import { formatArea, formatPhp } from "@/lib/geometry";

export const dynamic = "force-dynamic";

export default async function MyListingsPage() {
  const session = await getSessionContext();
  if (!session) redirect("/auth");

  const listings = await handleListMyListings(session.userId);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#184638]">My Land Listings</h1>
          <p className="text-sm text-[#4A5D56]">Track review status, administrator notes, and published blocks.</p>
        </div>
        <Link
          href="/sell"
          className="rounded-xl bg-[#184638] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#12352A]"
        >
          + Draw New Land
        </Link>
      </div>

      {listings.length === 0 ? (
        <div className="rounded-2xl border border-[#DCD6C8] bg-white p-10 text-center space-y-4">
          <p className="text-sm text-[#4A5D56]">You haven&apos;t submitted any land listings yet.</p>
          <Link
            href="/sell"
            className="inline-flex items-center gap-2 rounded-xl bg-[#184638] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#12352A]"
          >
            Draw &amp; List Your Land
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {listings.map((item) => {
            const totalSqm = item.blocks.reduce((s, b) => s + b.areaSqm, 0);
            const totalPhp = item.blocks.reduce((s, b) => s + b.pricePhp, 0);
            return (
              <article key={item.id} className="rounded-2xl border border-[#DCD6C8] bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#855B10]">
                      {item.cityMunicipality}, {item.province}
                    </p>
                    <h2 className="font-display text-xl font-bold text-[#184638]">{item.title}</h2>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${
                      item.status === "approved"
                        ? "bg-green-100 text-[#166534]"
                        : item.status === "rejected"
                        ? "bg-red-100 text-[#B42318]"
                        : "bg-amber-100 text-[#92400E]"
                    }`}
                  >
                    {item.status === "approved"
                      ? "Approved & Live"
                      : item.status === "rejected"
                      ? "Needs Changes"
                      : "Pending Review"}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap gap-6 text-sm text-[#4A5D56] tabular-nums">
                  <span>{item.blocks.length} blocks</span>
                  <span>{formatArea(totalSqm)}</span>
                  <span>Total asking: {formatPhp(totalPhp)}</span>
                  <span>{item.photos.length} photos</span>
                </div>

                {item.adminNotes ? (
                  <div className="mt-4 rounded-xl bg-[#F1EDE4] p-3.5 text-sm">
                    <strong className="text-[#184638]">Reviewer Notes:</strong>{" "}
                    <span className="text-[#16221E]">{item.adminNotes}</span>
                  </div>
                ) : null}

                <div className="mt-4 flex flex-wrap items-center gap-4">
                  <Link
                    href={`/listings/${item.id}`}
                    className="text-sm font-semibold text-[#184638] underline underline-offset-4"
                  >
                    {item.status === "approved" ? "View live listing →" : "Preview submission →"}
                  </Link>
                  <Link
                    href={`/my-listings/${item.id}/edit`}
                    className="rounded-lg border border-[#184638] px-3 py-1 text-xs font-semibold text-[#184638] hover:bg-[#F1EDE4]"
                  >
                    Edit Listing
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
