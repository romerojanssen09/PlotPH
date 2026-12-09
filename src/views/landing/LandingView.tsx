import Link from "next/link";
import {
  MapPin,
  Layers,
  ShieldCheck,
  MessageSquare,
  ArrowRight,
  Compass,
  Lock,
  Search,
  FileCheck2,
} from "lucide-react";
import type { PublicListingSummary } from "@/views/listings/ExploreView";
import { formatArea, formatPhp } from "@/lib/geometry";
import { LandingMotion } from "./LandingMotion";
import "./landing.css";

// Below this, a stats strip reads as emptiness rather than proof.
const MIN_LISTINGS_FOR_STATS = 3;

const BUYER_STEPS = [
  { icon: Search, title: "Search the map", copy: "Browse by location and see the drawn boundaries before you message anyone." },
  { icon: Layers, title: "Pick a block", copy: "Open a listing to see each block's size, price and photos. Draw a portion where the seller allows it." },
  { icon: MessageSquare, title: "Make an offer", copy: "Talk directly with the landowner and agree on next steps." },
];

const SELLER_STEPS = [
  { icon: Layers, title: "Draw your blocks", copy: "Mark the land you want to sell. Adjust corners on the map and see edge lengths as you draw." },
  { icon: ShieldCheck, title: "Submit for review", copy: "Add property photos and optional documents. PlotPH reviews the listing before it appears on the map." },
  { icon: MessageSquare, title: "Get offers", copy: "Buyers contact you about the blocks they want. You decide who to talk to." },
];

const FAQS = [
  {
    q: "What is a block?",
    a: "A block is one piece of a listing that you draw on the map. A seller can list one block or several, each with its own size and price, so buyers can ask about just the part they want.",
  },
  {
    q: "Is the parcel in the hero image a real listing?",
    a: "No. It is an illustration of how two blocks look on one map. The figures shown on it are samples.",
  },
  {
    q: "Who reviews listings?",
    a: "PlotPH reviews each listing before it appears on the map. Sellers can also add documents with their submission.",
  },
  {
    q: "Does PlotPH verify the land title for me?",
    a: "Treat a listing as a starting point. Before paying anything, ask the seller for the title (TCT or OCT) and the tax declaration, then confirm both with the Registry of Deeds and the local assessor's office.",
  },
  {
    q: "Can foreigners buy land?",
    a: "Philippine law generally limits private land ownership to Filipino citizens and Filipino-owned entities. Foreign buyers usually lease land or look at other structures, so ask a Philippine lawyer before making an offer. Our Privacy & Laws page has more.",
  },
  {
    q: "How is my information handled?",
    a: "The Privacy & Laws page explains how PlotPH treats your details, property photos and verification documents.",
  },
];

/** Decorative palm frond. Leaflets are placed along a curved stem. */
function PalmFrond({ className }: { className?: string }) {
  const P0 = [0, 210], P1 = [70, 40], P2 = [230, 30];
  const N = 15;
  const leaves = Array.from({ length: N }, (_, i) => {
    const t = 0.1 + (0.88 * i) / (N - 1);
    const u = 1 - t;
    const x = u * u * P0[0] + 2 * u * t * P1[0] + t * t * P2[0];
    const y = u * u * P0[1] + 2 * u * t * P1[1] + t * t * P2[1];
    const dx = 2 * u * (P1[0] - P0[0]) + 2 * t * (P2[0] - P1[0]);
    const dy = 2 * u * (P1[1] - P0[1]) + 2 * t * (P2[1] - P1[1]);
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    const len = 62 * (1 - 0.6 * t);
    const w = len * 0.17;
    const d = `M0 0Q${(len / 2).toFixed(1)} ${(-w).toFixed(1)} ${len.toFixed(1)} 0Q${(len / 2).toFixed(1)} ${w.toFixed(1)} 0 0Z`;
    return { x: x.toFixed(1), y: y.toFixed(1), angle, d };
  });
  return (
    <svg viewBox="-10 -40 280 290" className={className} aria-hidden="true" focusable="false">
      <path d={`M${P0[0]} ${P0[1]} Q${P1[0]} ${P1[1]} ${P2[0]} ${P2[1]}`} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      {leaves.map((l, i) => (
        <g key={i} fill="currentColor">
          <path d={l.d} transform={`translate(${l.x} ${l.y}) rotate(${(l.angle - 62).toFixed(1)})`} />
          <path d={l.d} transform={`translate(${l.x} ${l.y}) rotate(${(l.angle + 62).toFixed(1)})`} />
        </g>
      ))}
    </svg>
  );
}

export function LandingView({
  listings,
  isSignedIn,
}: {
  listings: PublicListingSummary[];
  isSignedIn: boolean;
}) {
  const featured = listings.slice(0, 3);
  const sellHref = isSignedIn ? "/sell" : "/auth?next=/sell";

  // Real numbers only. The strip is hidden until there is something to show.
  const totalSqm = listings.reduce(
    (sum, l) => sum + l.blocks.reduce((s, b) => s + b.areaSqm, 0),
    0,
  );
  const provinceCounts = new Map<string, number>();
  for (const l of listings) {
    if (l.province) provinceCounts.set(l.province, (provinceCounts.get(l.province) ?? 0) + 1);
  }
  const provinces = provinceCounts.size;
  const topProvinces = [...provinceCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  const stats = [
    { value: listings.length.toLocaleString("en-PH"), label: listings.length === 1 ? "approved listing" : "approved listings" },
    { value: provinces.toLocaleString("en-PH"), label: provinces === 1 ? "province" : "provinces" },
    { value: (totalSqm / 10000).toLocaleString("en-PH", { maximumFractionDigits: 1 }), label: "hectares mapped" },
  ];

  return (
    <div className="landing bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <LandingMotion />

      {/* Hero */}
      <div className="hero-nature">
      <section className="hero-grid mx-auto grid max-w-[96rem] items-center gap-9 px-4 pb-12 pt-10 sm:px-6 lg:grid-cols-[0.85fr_1fr] lg:gap-14 lg:px-10 lg:py-10">
        <div>
          <p className="mb-4 text-sm font-semibold text-[var(--brand-primary)]">
            A land marketplace for the Philippines
          </p>
          <h1 className="max-w-[15ch] text-balance text-[clamp(2.5rem,min(5.4vw,9svh),6rem)] leading-[1.04] font-semibold tracking-[-0.045em] text-[var(--brand-primary)]">
            Find land. See the boundaries.
          </h1>
          <p className="mt-5 max-w-[49ch] text-base leading-relaxed text-[var(--text-muted)] sm:text-lg">
            Explore land listings on a map, see which blocks are for sale, and talk directly with the landowner. Selling land? Draw the blocks you want to list.
          </p>

          {/* Quick search. Submits to /explore as ?q=...&maxPrice=... (see notes) */}
          <form
            action="/explore"
            method="get"
            role="search"
            className="mt-7 flex max-w-xl flex-col gap-2 rounded-xl border border-[var(--border-subtle)] bg-white p-2 sm:flex-row"
          >
            <label className="sr-only" htmlFor="landing-q">Province, city or barangay</label>
            <div className="flex min-h-11 flex-1 items-center gap-2 px-2">
              <MapPin className="size-4 shrink-0 text-[var(--brand-primary)]" aria-hidden="true" />
              <input
                id="landing-q"
                name="q"
                type="search"
                autoComplete="off"
                placeholder="Province, city or barangay"
                className="w-full bg-transparent text-sm outline-none placeholder:text-[var(--text-muted)]"
              />
            </div>
            <button
              type="submit"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[var(--brand-primary)] px-5 text-sm font-bold text-white hover:bg-[var(--brand-primary-hover)]"
            >
              <Search className="size-4" aria-hidden="true" />
              Search land
            </button>
          </form>

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Link
              href={sellHref}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-white px-4 text-sm font-semibold text-[var(--brand-primary)] hover:bg-[var(--bg-muted)]"
            >
              List your land
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link href="/explore" className="text-sm font-semibold text-[var(--brand-primary)] underline underline-offset-4">
              Explore the full map
            </Link>
          </div>

          {topProvinces.length > 0 ? (
            <div className="mt-6 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-[var(--text-muted)]">Browse by province</span>
              {topProvinces.map(([name, count]) => (
                <Link
                  key={name}
                  href={`/explore?q=${encodeURIComponent(name)}`}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-white px-3 font-semibold text-[var(--brand-primary)] hover:bg-[var(--bg-muted)]"
                >
                  {name}
                  <span className="font-normal tabular-nums text-[var(--text-muted)]">{count}</span>
                </Link>
              ))}
            </div>
          ) : null}

          <p className="mt-5 flex items-start gap-2 text-sm text-[var(--text-muted)]">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[var(--brand-primary)]" aria-hidden="true" />
            Every listing is reviewed before it appears on the map.
          </p>
        </div>

        <figure className="hero-figure relative">
          <PalmFrond className="hero-frond" />
          <div className="hero-arch relative aspect-[4/3] overflow-hidden bg-[#324a30]">
            <img
              src="/parcel-aerial.webp"
              srcSet="/parcel-aerial-small.webp 640w, /parcel-aerial.webp 1200w"
              sizes="(min-width: 1024px) 54vw, 100vw"
              width={1200}
              height={900}
              fetchPriority="high"
              alt="Illustrative aerial view of fields and a farm road with two sample blocks marked"
              className="absolute inset-0 size-full object-cover"
            />
            <div className="absolute inset-0" aria-hidden="true">
              <span className="parcel-block parcel-block-a" />
              <span className="parcel-block parcel-block-b" />
            </div>

            {/* The one interactive moment: hover, tap or focus a block for its details. */}
            <div className="parcel-pin parcel-pin-intro left-[33%] top-[42%]">
              <button type="button" className="parcel-label" aria-describedby="sample-a">Block A</button>
              <span id="sample-a" role="tooltip" className="parcel-card">
                <strong>Sample block</strong>
                <span>1,240 sqm</span>
                <span>₱2,480,000</span>
                <span className="parcel-status parcel-status-sale">For sale</span>
              </span>
            </div>
            <div className="parcel-pin left-[66%] top-[46%]">
              <button type="button" className="parcel-label" aria-describedby="sample-b">Block B</button>
              <span id="sample-b" role="tooltip" className="parcel-card">
                <strong>Sample block</strong>
                <span>1,560 sqm</span>
                <span>₱3,120,000</span>
                <span className="parcel-status parcel-status-reserved">Reserved</span>
              </span>
            </div>
          </div>
          <figcaption className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-2 pt-3 text-sm">
            <span className="inline-flex items-center gap-2 font-bold text-[var(--brand-primary)]">
              <Layers className="size-4" aria-hidden="true" />
              Example parcel
            </span>
            <span className="text-[var(--text-muted)]">Tap a block. Figures are samples.</span>
          </figcaption>
        </figure>
      </section>
      </div>

      {/* Live numbers from approved listings */}
      {listings.length >= MIN_LISTINGS_FOR_STATS ? (
        <section aria-label="PlotPH in numbers" className="border-y border-[var(--border-subtle)] bg-white">
          <dl className="mx-auto grid max-w-7xl grid-cols-3 gap-4 px-4 py-6 sm:px-6">
            {stats.map((s) => (
              <div key={s.label} className="flex flex-col">
                <dd className="order-1 text-2xl font-semibold tabular-nums text-[var(--brand-primary)] sm:text-3xl">{s.value}</dd>
                <dt className="order-2 text-sm text-[var(--text-muted)]">{s.label}</dt>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      {/* How it works: two tracks */}
      <section aria-labelledby="how-plotph-works" className="border-b border-[var(--border-subtle)] bg-white py-11 sm:py-15">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <h2 id="how-plotph-works" className="text-3xl font-semibold text-[var(--brand-primary)] sm:text-4xl">
            How PlotPH works
          </h2>
          <div className="mt-8 grid gap-10 lg:grid-cols-2 lg:gap-14" data-aos="parcel-rise">
            {[
              { heading: "If you're buying", steps: BUYER_STEPS, cta: { href: "/explore", label: "Explore the map" } },
              { heading: "If you're selling", steps: SELLER_STEPS, cta: { href: sellHref, label: "List your land" } },
            ].map(({ heading, steps, cta }) => (
              <div key={heading}>
                <h3 className="text-xl font-semibold text-[var(--brand-primary)]">{heading}</h3>
                <ol className="mt-3">
                  {steps.map(({ icon: Icon, title, copy }, index) => (
                    <li key={title} className="flex items-start gap-3 border-t border-[var(--border-subtle)] py-4">
                      <Icon className="mt-1 size-5 shrink-0 text-[var(--brand-primary)]" aria-hidden="true" />
                      <div>
                        <h4 className="text-lg font-semibold text-[var(--brand-primary)]">{index + 1}. {title}</h4>
                        <p className="mt-1 max-w-[46ch] leading-relaxed text-[var(--text-muted)]">{copy}</p>
                      </div>
                    </li>
                  ))}
                </ol>
                <Link href={cta.href} className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--brand-primary)] underline underline-offset-4">
                  {cta.label}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Approved Listings */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-3xl font-semibold text-[var(--brand-primary)] sm:text-4xl">Recently approved listings</h2>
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
            <h3 className="mt-3 text-xl font-semibold text-[#184638]">
              No approved listings yet
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#4A5D56]">
              Listings appear here after a landowner submits drawn blocks and photos and PlotPH approves them. Be one of the first.
            </p>
            <Link
              href={sellHref}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#184638] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#12352A]"
            >
              List your land
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((listing) => {
              const area = listing.blocks.reduce((s, b) => s + b.areaSqm, 0);
              const minPrice = listing.blocks.length > 0 ? Math.min(...listing.blocks.map((b) => b.pricePhp)) : 0;
              const cover = listing.photos[0];
              return (
                <article
                  key={listing.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-[#DCD6C8] bg-white transition-shadow hover:shadow-md"
                >
                  <div className="relative h-48 w-full bg-[#F1EDE4]">
                    {cover ? (
                      <img src={`/api/media/${cover.objectKey}`} alt={cover.altText} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                    ) : null}
                    <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#184638] px-2.5 py-1 text-xs font-semibold text-white">
                      <Layers className="h-3 w-3" aria-hidden="true" />
                      {listing.blocks.length} {listing.blocks.length === 1 ? "block" : "blocks"}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div className="space-y-1.5">
                      <p className="text-sm font-semibold text-[#855B10]">
                        {listing.barangay ? `${listing.barangay}, ` : ""}
                        {listing.cityMunicipality}, {listing.province}
                      </p>
                      <h3 className="text-lg font-semibold text-[#184638]">{listing.title}</h3>
                      <p className="line-clamp-2 text-sm text-[#4A5D56]">{listing.description}</p>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-[#DCD6C8] pt-3 text-sm tabular-nums">
                      <span>{formatArea(area)}</span>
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

      {/* Trust & safety (replaces the privacy strip) */}
      <section aria-labelledby="trust-heading" className="border-y border-[#DCD6C8] bg-[#F1EDE4] py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <h2 id="trust-heading" className="max-w-[24ch] text-3xl font-semibold text-[var(--brand-primary)] sm:text-4xl">
            Buy with your eyes open
          </h2>
          <p className="mt-3 max-w-[60ch] leading-relaxed text-[var(--text-muted)]">
            A map shows you the shape of the land. It does not prove who owns it. Check these before you pay anything.
          </p>
          <ul className="mt-8 grid gap-8 md:grid-cols-3">
            {[
              { icon: ShieldCheck, title: "We review every listing", copy: "PlotPH checks each submission before it appears on the map." },
              { icon: FileCheck2, title: "Check the papers yourself", copy: "Ask for the title (TCT or OCT) and tax declaration. Confirm both with the Registry of Deeds and the local assessor." },
              { icon: Lock, title: "Know how your data is used", copy: "Read how PlotPH handles your details, photos and verification documents." },
            ].map(({ icon: Icon, title, copy }) => (
              <li key={title} className="flex items-start gap-3 border-t border-[#DCD6C8] pt-5">
                <Icon className="mt-1 size-5 shrink-0 text-[var(--brand-primary)]" aria-hidden="true" />
                <div>
                  <h3 className="text-lg font-semibold text-[var(--brand-primary)]">{title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-[#4A5D56]">{copy}</p>
                </div>
              </li>
            ))}
          </ul>
          <Link
            href="/privacy"
            className="mt-8 inline-flex min-h-11 items-center rounded-xl border border-[#184638] bg-white px-4 text-sm font-semibold text-[#184638] hover:bg-[#FAF8F4]"
          >
            Read Privacy &amp; Laws
          </Link>
        </div>
      </section>

      {/* FAQ */}
      <section aria-labelledby="faq-heading" className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <h2 id="faq-heading" className="text-3xl font-semibold text-[var(--brand-primary)] sm:text-4xl">
          Questions
        </h2>
        <div className="mt-6 border-b border-[var(--border-subtle)]">
          {FAQS.map(({ q, a }) => (
            <details key={q} className="faq border-t border-[var(--border-subtle)]">
              <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-4 py-3 text-lg font-semibold text-[var(--brand-primary)]">
                {q}
                <span className="faq-icon" aria-hidden="true" />
              </summary>
              <p className="max-w-[62ch] pb-5 leading-relaxed text-[var(--text-muted)]">{a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Closing CTA */}
      <section className="bg-[var(--brand-primary)] py-14 text-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:px-6 md:flex-row md:items-center">
          <div>
            <h2 className="max-w-[22ch] text-3xl font-semibold sm:text-4xl">Own land you want to sell?</h2>
            <p className="mt-2 max-w-[48ch] text-white/80">Draw your blocks, add photos, and submit for review.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href={sellHref} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-white px-5 text-sm font-bold text-[var(--brand-primary)] hover:bg-[var(--bg-muted)]">
              List your land
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link href="/explore" className="inline-flex min-h-11 items-center rounded-lg border border-white/40 px-5 text-sm font-semibold text-white hover:bg-white/10">
              Explore the map
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
