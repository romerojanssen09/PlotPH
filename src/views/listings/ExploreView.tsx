"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Source, Layer, Marker } from "react-map-gl/mapbox";
import type { Feature, Polygon } from "geojson";
import { MapPin, ArrowRight, Layers, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { MapCanvas } from "@/views/map/MapCanvas";
import { formatArea, formatPhp } from "@/lib/geometry";

export interface PublicListingSummary {
  id: string;
  title: string;
  description: string;
  province: string;
  cityMunicipality: string;
  barangay: string | null;
  centerLat: number;
  centerLng: number;
  blocks: Array<{
    id: string;
    label: string;
    geojson: unknown;
    areaSqm: number;
    pricePhp: number;
  }>;
  photos: Array<{
    id: string;
    objectKey: string;
    altText: string;
  }>;
}

export function ExploreView({
  listings,
  initialSearch,
}: {
  listings: PublicListingSummary[];
  initialSearch: string;
}) {
  const [unit, setUnit] = useState<"sqm" | "ha">("sqm");
  const [search, setSearch] = useState(initialSearch);
  const [panelOpen, setPanelOpen] = useState(true);
  const [sheetHeight, setSheetHeight] = useState<"half" | "full">("half");
  const [dragDeltaY, setDragDeltaY] = useState(0);
  const dragStartYRef = useRef<number | null>(null);
  const didDragRef = useRef(false);

  const filtered = useMemo(() => {
    const terms = search.trim().toLowerCase().split(/[\s,]+/).filter(Boolean);
    if (!terms.length) return listings;
    return listings.filter((listing) => {
      const location = [listing.title, listing.barangay, listing.cityMunicipality, listing.province].join(" ").toLowerCase();
      return terms.every((term) => location.includes(term));
    });
  }, [listings, search]);

  const allBlocksGeoJson = useMemo(() => {
    const features: Feature<Polygon>[] = [];
    for (const l of filtered) {
      for (const b of l.blocks) {
        features.push(b.geojson as Feature<Polygon>);
      }
    }
    return { type: "FeatureCollection" as const, features };
  }, [filtered]);

  return (
    <div className="relative h-full w-full overflow-hidden">
      <MapCanvas
        edgeToEdge
        heightClass="h-full"
        autoLocate={filtered.length === 0}
        initialViewState={{
          latitude: filtered[0]?.centerLat ?? 10.6765,
          longitude: filtered[0]?.centerLng ?? 122.9509,
          zoom: filtered.length > 0 ? 11 : 13,
        }}
        fallbackText="Allow interactive maps to explore approved land boundaries across the Philippines."
      >
        <Source id="approved-blocks" type="geojson" data={allBlocksGeoJson}>
          <Layer
            id="approved-blocks-fill"
            type="fill"
            paint={{ "fill-color": "#E9BB70", "fill-opacity": 0.35 }}
          />
          <Layer
            id="approved-blocks-line"
            type="line"
            paint={{ "line-color": "#184638", "line-width": 2.5 }}
          />
        </Source>

        {filtered.map((l) => (
          <Marker key={l.id} longitude={l.centerLng} latitude={l.centerLat} anchor="bottom">
            <Link
              href={`/listings/${l.id}`}
              className="flex items-center gap-1 rounded-full border border-[#184638] bg-white px-2.5 py-1 text-xs font-bold text-[#184638] shadow-md hover:bg-[#E9BB70]"
            >
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="max-w-[140px] truncate">{l.title}</span>
            </Link>
          </Marker>
        ))}
      </MapCanvas>

      {/* Floating Left Panel on Desktop; 50%/100% Draggable Bottom Sheet on Mobile */}
      {panelOpen ? (
        <aside
          aria-label="Search and approved land listings"
          style={
            dragDeltaY !== 0
              ? {
                  height:
                    sheetHeight === "full"
                      ? `calc(100% - 0.75rem - ${Math.max(0, dragDeltaY)}px)`
                      : `calc(50% - ${dragDeltaY}px)`,
                }
              : undefined
          }
          className={`absolute bottom-0 left-0 right-0 z-20 flex flex-col overflow-hidden rounded-t-2xl border border-[#DCD6C8] bg-white/95 shadow-xl backdrop-blur-md sm:bottom-6 sm:left-3 sm:right-auto sm:top-3 sm:h-auto sm:w-full sm:max-w-sm sm:rounded-2xl ${
            dragDeltaY === 0 ? "transition-[height] duration-300 ease-out" : ""
          } ${sheetHeight === "full" ? "h-[calc(100%-0.5rem)]" : "h-[50%]"}`}
        >
          {/* Mobile drag handle (—) */}
          <div
            role="button"
            tabIndex={0}
            aria-label={sheetHeight === "full" ? "Drag down or tap for half height" : "Drag up or tap for full height"}
            onClick={() => {
              if (didDragRef.current) {
                didDragRef.current = false;
                return;
              }
              setSheetHeight((h) => (h === "half" ? "full" : "half"));
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setSheetHeight((h) => (h === "half" ? "full" : "half"));
              }
            }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              dragStartYRef.current = e.clientY;
              didDragRef.current = false;
            }}
            onPointerMove={(e) => {
              if (dragStartYRef.current === null) return;
              const delta = e.clientY - dragStartYRef.current;
              if (Math.abs(delta) > 6) didDragRef.current = true;
              setDragDeltaY(delta);
            }}
            onPointerUp={(e) => {
              if (dragStartYRef.current === null) return;
              const delta = e.clientY - dragStartYRef.current;
              dragStartYRef.current = null;
              setDragDeltaY(0);
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
              if (delta < -35) {
                setSheetHeight("full");
              } else if (delta > 110 && sheetHeight === "half") {
                setPanelOpen(false);
              } else if (delta > 35) {
                setSheetHeight("half");
              }
            }}
            className="flex touch-none cursor-grab items-center justify-center py-2.5 active:cursor-grabbing sm:hidden"
          >
            <span className="h-1.5 w-11 rounded-full bg-[#DCD6C8]" />
          </div>

          <div className="space-y-2.5 border-b border-[#DCD6C8] px-4 pb-3 pt-1 sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-[#855B10]">
                  Explore Verified Land
                </p>
                <h1 className="font-display text-lg font-bold text-[#184638]">Available Parcels</h1>
              </div>
              <button
                type="button"
                onClick={() => setPanelOpen(false)}
                aria-label="Hide listings panel"
                className="rounded-lg p-1.5 text-[#4A5D56] hover:bg-[#F1EDE4]"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="search-land" className="sr-only">
                Search by title, barangay, city, or province
              </label>
              <input
                id="search-land"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search province, city, or title..."
                className="flex-1 rounded-xl border border-[#DCD6C8] bg-white px-3 py-1.5 text-sm text-[#16221E] placeholder:text-[#4A5D56]"
              />
              <div className="flex items-center gap-0.5 rounded-xl border border-[#DCD6C8] bg-[#F1EDE4] p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setUnit("sqm")}
                  className={`rounded-lg px-2 py-1 ${unit === "sqm" ? "bg-white text-[#184638] shadow-xs" : "text-[#4A5D56]"}`}
                >
                  sqm
                </button>
                <button
                  type="button"
                  onClick={() => setUnit("ha")}
                  className={`rounded-lg px-2 py-1 ${unit === "ha" ? "bg-white text-[#184638] shadow-xs" : "text-[#4A5D56]"}`}
                >
                  ha
                </button>
              </div>
            </div>

            {listings.length > 0 ? (
              <p aria-live="polite" className="text-[11px] font-semibold text-[#4A5D56]">
                Showing {filtered.length} of {listings.length} verified properties
              </p>
            ) : null}
          </div>

          <div
            onScroll={(e) => {
              if (sheetHeight === "half" && e.currentTarget.scrollTop > 16) {
                setSheetHeight("full");
              }
            }}
            className="flex-1 space-y-3 overflow-y-auto p-3"
          >
            {listings.length === 0 ? (
              <div className="rounded-xl bg-[#FAF8F4] p-5 text-center">
                <p className="font-display text-base font-bold text-[#184638]">No approved listings yet</p>
                <p className="mt-1 text-xs text-[#4A5D56]">
                  Listings appear here once drawn blocks and photos are approved.
                </p>
                <Link
                  href="/sell"
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#184638] px-4 py-2 text-xs font-semibold text-white hover:bg-[#12352A]"
                >
                  Draw &amp; List Your Land
                </Link>
              </div>
            ) : filtered.length === 0 ? (
              <div className="rounded-xl bg-[#FAF8F4] p-5 text-center">
                <p className="font-display text-base font-bold text-[#184638]">No matches for &ldquo;{search}&rdquo;</p>
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="mt-3 rounded-xl border border-[#184638] px-3.5 py-1.5 text-xs font-semibold text-[#184638] hover:bg-[#F1EDE4]"
                >
                  Clear Search
                </button>
              </div>
            ) : (
              filtered.map((listing) => {
                const totalSqm = listing.blocks.reduce((s, b) => s + b.areaSqm, 0);
                const minPrice =
                  listing.blocks.length > 0 ? Math.min(...listing.blocks.map((b) => b.pricePhp)) : 0;
                const cover = listing.photos[0];
                return (
                  <article
                    key={listing.id}
                    className="overflow-hidden rounded-xl border border-[#DCD6C8] bg-white shadow-xs transition-shadow hover:shadow-md"
                  >
                    <div className="relative h-28 w-full bg-[#F1EDE4]">
                      {cover ? (
                        <img
                          src={`/api/media/${cover.objectKey}`}
                          alt={cover.altText}
                          className="h-full w-full object-cover"
                        />
                      ) : null}
                      <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-[#184638] px-2 py-0.5 text-[11px] font-semibold text-white">
                        <Layers className="h-3 w-3" aria-hidden="true" />
                        {listing.blocks.length} {listing.blocks.length === 1 ? "Block" : "Blocks"}
                      </span>
                    </div>
                    <div className="p-3 space-y-1.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#855B10]">
                        {listing.barangay ? `${listing.barangay}, ` : ""}
                        {listing.cityMunicipality}, {listing.province}
                      </p>
                      <h2 className="font-display text-sm font-bold text-[#184638]">{listing.title}</h2>
                      <div className="flex items-center justify-between text-xs tabular-nums text-[#4A5D56]">
                        <span>{formatArea(totalSqm, unit)}</span>
                        <span className="font-bold text-[#184638]">From {formatPhp(minPrice)}</span>
                      </div>
                      <Link
                        href={`/listings/${listing.id}`}
                        className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#184638] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#12352A]"
                      >
                        Inspect &amp; Draw Offer
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </aside>
      ) : (
        <button
          type="button"
          onClick={() => setPanelOpen(true)}
          className="absolute left-3 top-3 z-20 inline-flex items-center gap-1.5 rounded-xl border border-[#DCD6C8] bg-white/95 px-3 py-2 text-xs font-semibold text-[#184638] shadow-md backdrop-blur hover:bg-[#F1EDE4]"
        >
          <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
          Show Listings ({filtered.length})
        </button>
      )}
    </div>
  );
}
