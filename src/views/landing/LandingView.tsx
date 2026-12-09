import Link from "next/link";
import {
  MapPin,
  Layers,
  ShieldCheck,
  MessageSquare,
  ArrowRight,
  Compass,
  Lock,
} from "lucide-react";
import type { PublicListingSummary } from "@/views/listings/ExploreView";
import { formatArea, formatPhp } from "@/lib/geometry";
import { LandingMotion } from "./LandingMotion";
import "./landing.css";

export function LandingView({
  listings,
  isSignedIn,
}: {
  listings: PublicListingSummary[];
  isSignedIn: boolean;
}) {
  const featured = listings.slice(0, 3);
  const sellHref = isSignedIn ? "/sell" : "/auth?next=/sell";

  return (
    <div className="landing bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <LandingMotion />
      <section className="mx-auto grid max-w-7xl items-center gap-9 px-4 pb-12 pt-10 sm:px-6 lg:grid-cols-[0.9fr_1fr] lg:gap-14 lg:py-20">
        <div>
          <p className="mb-4 text-sm font-semibold text-[var(--brand-primary)]">
            A land marketplace for the Philippines
          </p>
          <h1 className="max-w-[15ch] text-balance text-[clamp(2.5rem,5.1vw,4.6rem)] leading-[1.04] font-semibold tracking-[-0.045em] text-[var(--brand-primary)]">
            Find land. See the boundaries.
          </h1>
          <p className="mt-5 max-w-[49ch] text-base leading-relaxed text-[var(--text-muted)] sm:text-lg">
            Explore land listings on a map, see which blocks are for sale, and talk directly with the landowner. Selling land? Draw the blocks you want to list.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/explore" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[var(--brand-primary)] px-4 py-3 text-sm font-bold text-white hover:bg-[var(--brand-primary-hover)] sm:px-5">
              <MapPin className="size-4" aria-hidden="true" />
              Explore the map
            </Link>
            <Link href={sellHref} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-white px-4 py-3 text-sm font-semibold text-[var(--brand-primary)] hover:bg-[var(--bg-muted)] sm:px-5">
              List your land
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <figure className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-white">
          <div className="relative aspect-[4/3] overflow-hidden bg-[#324a30]">
            <img
              src="/parcel-aerial.webp"
              srcSet="/parcel-aerial-small.webp 640w, /parcel-aerial.webp 1200w"
              sizes="(min-width: 1280px) 620px, (min-width: 1024px) 52vw, 100vw"
              width={1200}
              height={900}
              fetchPriority="high"
              alt="Illustrative aerial view of fields and a farm road with two sample blocks marked"
              className="absolute inset-0 size-full object-cover"
            />
            <div className="absolute inset-0" aria-hidden="true">
              <span className="parcel-block parcel-block-a" />
              <span className="parcel-block parcel-block-b" />
              <span className="parcel-label left-[33%] top-[42%]">Block A</span>
              <span className="parcel-label left-[66%] top-[46%]">Block B</span>
            </div>
          </div>
          <figcaption className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-3 text-sm sm:px-5">
            <span className="inline-flex items-center gap-2 font-bold text-[var(--brand-primary)]">
              <Layers className="size-4" aria-hidden="true" />
              Example parcel
            </span>
            <span className="text-[var(--text-muted)]">Two blocks on one map</span>
          </figcaption>
        </figure>
      </section>

      <section aria-labelledby="how-plotph-works" className="border-y border-[var(--border-subtle)] bg-white py-11 sm:py-15">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <h2 id="how-plotph-works" className="text-3xl font-semibold text-[var(--brand-primary)] sm:text-4xl">
            How PlotPH works
          </h2>
          <ol className="mt-5 grid gap-x-8 md:grid-cols-3" data-aos="parcel-rise">
            {[
              { icon: Layers, title: "Draw your blocks", copy: "Mark the land you want to sell. Adjust corners on the map and see edge lengths as you draw." },
              { icon: ShieldCheck, title: "Submit for review", copy: "Add property photos and optional documents. PlotPH reviews the listing before it appears on the map." },
              { icon: MessageSquare, title: "Make an offer", copy: "Select a block or draw a portion where available, then discuss your offer with the landowner." },
            ].map(({ icon: Icon, title, copy }, index) => (
              <li key={title} className="flex items-start gap-3 border-t border-[var(--border-subtle)] py-5 md:flex-col md:gap-4">
                <Icon className="mt-0.5 size-5 shrink-0 text-[var(--brand-primary)]" aria-hidden="true" />
                <div>
                  <h3 className="text-xl font-semibold text-[var(--brand-primary)]">{index + 1}. {title}</h3>
                  <p className="mt-1.5 max-w-[40ch] leading-relaxed text-[var(--text-muted)]">{copy}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Featured Approved Listings */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl font-bold text-[#184638]">Recently approved listings</h2>
          </div>
          <Link
            href="/explore"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#184638] underline underline-offset-4"
          >
            Explore all listings
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {featured.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-[#DCD6C8] bg-white p-10 text-center">
            <Compass className="mx-auto h-8 w-8 text-[#184638]" aria-hidden="true" />
            <h3 className="mt-3 font-display text-xl font-bold text-[#184638]">
              No approved land listings published yet
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#4A5D56]">
              Listings appear here once a landowner submits their drawn blocks and photos and an administrator approves them.
            </p>
            <Link
              href={sellHref}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#184638] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#12352A]"
            >
              List Your Land First
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3" data-aos="parcel-rise">
            {featured.map((listing) => {
              const totalSqm = listing.blocks.reduce((s, b) => s + b.areaSqm, 0);
              const minPrice = listing.blocks.length > 0 ? Math.min(...listing.blocks.map((b) => b.pricePhp)) : 0;
              const cover = listing.photos[0];
              return (
                <article
                  key={listing.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-[#DCD6C8] bg-white shadow-xs transition-shadow hover:shadow-md"
                >
                  <div className="relative h-48 w-full bg-[#F1EDE4]">
                    {cover ? (
                      <img src={`/api/media/${cover.objectKey}`} alt={cover.altText} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                    ) : null}
                    <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#184638] px-2.5 py-1 text-xs font-semibold text-white">
                      <Layers className="h-3 w-3" aria-hidden="true" />
                      {listing.blocks.length} {listing.blocks.length === 1 ? "Block" : "Blocks"}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#855B10]">
                        {listing.barangay ? `${listing.barangay}, ` : ""}
                        {listing.cityMunicipality}, {listing.province}
                      </p>
                      <h3 className="font-display text-lg font-bold text-[#184638]">{listing.title}</h3>
                      <p className="line-clamp-2 text-sm text-[#4A5D56]">{listing.description}</p>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-[#DCD6C8] pt-3 text-sm tabular-nums">
                      <span>{formatArea(totalSqm)}</span>
                      <span className="font-bold text-[#184638]">From {formatPhp(minPrice)}</span>
                    </div>
                    <Link
                      href={`/listings/${listing.id}`}
                      className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#184638] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#12352A]"
                    >
                      View listing
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Privacy & Compliance Strip */}
      <section className="border-t border-[#DCD6C8] bg-[#F1EDE4] py-12">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:px-6 md:flex-row md:items-center">
          <div className="flex items-start gap-3">
            <Lock className="mt-1 h-5 w-5 shrink-0 text-[#184638]" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="font-display text-lg font-bold text-[#184638]">
                Privacy and legal information
              </h2>
              <p className="max-w-2xl text-sm text-[#4A5D56]">
                Read how PlotPH handles your information, property photos, and verification documents.
              </p>
            </div>
          </div>
          <Link
            href="/privacy"
            className="shrink-0 rounded-xl border border-[#184638] bg-white px-4 py-2 text-sm font-semibold text-[#184638] hover:bg-[#FAF8F4]"
          >
            Read Privacy &amp; Laws
          </Link>
        </div>
      </section>
    </div>
  );
}
