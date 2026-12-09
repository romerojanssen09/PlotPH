import React from "react";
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

export function LandingView({
  listings,
  isSignedIn,
}: {
  listings: PublicListingSummary[];
  isSignedIn: boolean;
}) {
  const featured = listings.slice(0, 3);

  return (
    <div className="bg-[#FAF8F4] text-[#16221E]">
      {/* Hero Section */}
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-12 sm:px-6 lg:py-20">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#DCD6C8] bg-white px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-[#184638]">
              <img src="/plotph-mark.svg" alt="" className="h-4 w-4 rounded" />
              <span>Direct Land Marketplace · Philippines</span>
            </div>

            <h1 className="font-display text-4xl font-bold leading-tight text-[#184638] sm:text-5xl">
              Draw Your Land Boundaries. Negotiate Directly.
            </h1>

            <p className="max-w-2xl text-base leading-relaxed text-[#4A5D56] sm:text-lg">
              PlotPH lets any landowner draw multiple land blocks for sale on one interactive map, verify listings with real photos, and connect directly with buyers through live in-app chat.
            </p>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/explore"
                className="inline-flex items-center gap-2 rounded-xl bg-[#184638] px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#12352A]"
              >
                <MapPin className="h-4 w-4" aria-hidden="true" />
                Explore Live Map
              </Link>
              <Link
                href={isSignedIn ? "/sell" : "/auth"}
                className="inline-flex items-center gap-2 rounded-xl border border-[#184638] bg-white px-6 py-3 text-sm font-semibold text-[#184638] hover:bg-[#F1EDE4]"
              >
                {isSignedIn ? "Draw & Sell Land" : "Sign In to List or Inquire"}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Visual Parcel Illustration Card */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl border border-[#DCD6C8] bg-white p-6 shadow-lg">
              <div className="flex items-center justify-between border-b border-[#DCD6C8] pb-3">
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full bg-[#184638]" />
                  <span className="text-xs font-bold text-[#184638]">Interactive Parcel Preview</span>
                </div>
                <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-[11px] font-bold text-[#166534]">
                  Admin Verified
                </span>
              </div>

              <div className="mt-4 rounded-2xl bg-[#F1EDE4] p-5">
                <svg
                  viewBox="0 0 320 200"
                  role="img"
                  aria-label="Illustration of a subdivided land parcel with Block A and Block B and meter edge labels"
                  className="w-full"
                >
                  <rect width="320" height="200" rx="12" fill="#E6EFEA" />
                  <path d="M0 155 Q160 120 320 145" stroke="#CBD5E1" strokeWidth="14" fill="none" />
                  {/* Block A */}
                  <polygon
                    points="55,40 165,30 175,115 65,125"
                    fill="#E9BB70"
                    fillOpacity="0.65"
                    stroke="#184638"
                    strokeWidth="3"
                  />
                  {/* Block B */}
                  <polygon
                    points="165,30 265,45 255,120 175,115"
                    fill="#184638"
                    fillOpacity="0.22"
                    stroke="#184638"
                    strokeWidth="3"
                  />
                  {/* Corner dots */}
                  <circle cx="55" cy="40" r="6" fill="#E9BB70" stroke="#184638" strokeWidth="2.5" />
                  <circle cx="165" cy="30" r="4.5" fill="#184638" stroke="#FFFFFF" strokeWidth="1.5" />
                  <circle cx="265" cy="45" r="4.5" fill="#184638" stroke="#FFFFFF" strokeWidth="1.5" />
                  <circle cx="255" cy="120" r="4.5" fill="#184638" stroke="#FFFFFF" strokeWidth="1.5" />
                  <circle cx="175" cy="115" r="4.5" fill="#184638" stroke="#FFFFFF" strokeWidth="1.5" />
                  <circle cx="65" cy="125" r="4.5" fill="#184638" stroke="#FFFFFF" strokeWidth="1.5" />
                  {/* Labels */}
                  <text x="112" y="82" textAnchor="middle" fill="#184638" fontSize="13" fontWeight="700">
                    Block A
                  </text>
                  <text x="215" y="82" textAnchor="middle" fill="#184638" fontSize="13" fontWeight="700">
                    Block B
                  </text>
                  <rect x="85" y="18" width="50" height="18" rx="9" fill="#FFFFFF" stroke="#184638" />
                  <text x="110" y="31" textAnchor="middle" fill="#184638" fontSize="10" fontWeight="700">
                    42.5 m
                  </text>
                </svg>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-xl bg-[#FAF8F4] p-2.5">
                  <p className="font-bold text-[#184638]">Meter Labels</p>
                  <p className="text-[11px] text-[#4A5D56]">Live edge sizes</p>
                </div>
                <div className="rounded-xl bg-[#FAF8F4] p-2.5">
                  <p className="font-bold text-[#184638]">GPS Corners</p>
                  <p className="text-[11px] text-[#4A5D56]">On-site marking</p>
                </div>
                <div className="rounded-xl bg-[#FAF8F4] p-2.5">
                  <p className="font-bold text-[#184638]">Boundary Check</p>
                  <p className="text-[11px] text-[#4A5D56]">Prevents overlap</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="border-y border-[#DCD6C8] bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-bold uppercase tracking-widest text-[#855B10]">How PlotPH Works</p>
            <h2 className="font-display text-3xl font-bold text-[#184638]">
              Built for Transparent Land Transactions
            </h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            <article className="space-y-3 rounded-2xl border border-[#DCD6C8] bg-[#FAF8F4] p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#184638] text-white">
                <Layers className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="font-display text-xl font-bold text-[#184638]">1. Draw Block by Block</h3>
              <p className="text-sm text-[#4A5D56]">
                Draw multiple lots on one map, drag corners to adjust, see live meter lengths between dots, or mark corners using your device GPS on-site.
              </p>
            </article>

            <article className="space-y-3 rounded-2xl border border-[#DCD6C8] bg-[#FAF8F4] p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#184638] text-white">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="font-display text-xl font-bold text-[#184638]">2. Verified Before Publishing</h3>
              <p className="text-sm text-[#4A5D56]">
                Upload multiple property photos and optional verification documents. Administrators review every submission with clear approval or feedback notes.
              </p>
            </article>

            <article className="space-y-3 rounded-2xl border border-[#DCD6C8] bg-[#FAF8F4] p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#184638] text-white">
                <MessageSquare className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="font-display text-xl font-bold text-[#184638]">3. Draw Your Offer &amp; Chat Live</h3>
              <p className="text-sm text-[#4A5D56]">
                Buyers select blocks or draw the exact portion they want. If a drawing goes outside the landowner&apos;s marks, the system alerts you and lets you clip it cleanly.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* Featured Approved Listings */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#855B10]">Verified Parcels</p>
            <h2 className="font-display text-3xl font-bold text-[#184638]">Recently Approved Land</h2>
          </div>
          <Link
            href="/explore"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#184638] underline underline-offset-4"
          >
            Open Full-Screen Map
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
              href={isSignedIn ? "/sell" : "/auth"}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#184638] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#12352A]"
            >
              List Your Land First
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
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
                      <img src={`/api/media/${cover.objectKey}`} alt={cover.altText} className="h-full w-full object-cover" />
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
                      Inspect &amp; Draw Offer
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
                Privacy-First &amp; Aligned with Philippine Law
              </h2>
              <p className="max-w-2xl text-sm text-[#4A5D56]">
                Compliant with RA 10173 (Data Privacy Act of 2012), RA 8792, RA 7394, and RA 9646. Zero ad trackers, automatic photo GPS tag removal, and no saved device location.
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
