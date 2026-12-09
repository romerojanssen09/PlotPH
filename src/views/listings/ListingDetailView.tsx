"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as turf from "@turf/turf";
import type { Feature, Polygon, Position } from "geojson";
import { Send, Layers, PenTool, X, ZoomIn, PanelRightOpen, Phone, ChevronDown } from "lucide-react";
import { DrawMap, type ExistingBlockFeature } from "@/views/map/DrawMap";
import { closeRing, formatArea, formatPhp } from "@/lib/geometry";

export interface ListingDetailData {
  id: string;
  ownerId: string;
  ownerDisplayName?: string | null;
  ownerPhoneNumber?: string | null;
  title: string;
  description: string;
  province: string;
  cityMunicipality: string;
  barangay: string | null;
  saleMode?: "blocks_only" | "allow_portions";
  status: "pending" | "approved" | "rejected";
  centerLat: number;
  centerLng: number;
  blocks: Array<{
    id: string;
    label: string;
    geojson: unknown;
    areaSqm: number;
    pricePhp: number;
    pricingMode?: "per_block" | "per_sqm";
    saleMode?: "blocks_only" | "allow_portions";
    notes: string | null;
  }>;
  photos: Array<{
    id: string;
    objectKey: string;
    altText: string;
    visibility: "public" | "verification";
  }>;
  soldBlockIds?: string[];
  soldPortions?: Array<{
    id: string;
    geojson: unknown;
    areaSqm: number;
  }>;
}

export function ListingDetailView({
  listing,
  viewerUserId,
}: {
  listing: ListingDetailData;
  viewerUserId: string | null;
}) {
  const router = useRouter();
  const [unit, setUnit] = useState<"sqm" | "ha">("sqm");
  const [panelOpen, setPanelOpen] = useState(true);
  const [sheetHeight, setSheetHeight] = useState<"half" | "full">("half");
  const [dragDeltaY, setDragDeltaY] = useState(0);
  const dragStartYRef = useRef<number | null>(null);
  const didDragRef = useRef(false);
  const [selectionMode, setSelectionMode] = useState<"blocks" | "custom_draw">("blocks");
  const soldBlockIds = listing.soldBlockIds ?? [];
  const soldPortions = listing.soldPortions ?? [];
  const firstAvailableBlock = listing.blocks.find((b) => !soldBlockIds.includes(b.id));
  const [selectedBlockIds, setSelectedBlockIds] = useState<string[]>(
    firstAvailableBlock ? [firstAvailableBlock.id] : []
  );
  const [inspectedBlockId, setInspectedBlockId] = useState(firstAvailableBlock?.id);
  const inspectedBlock =
    listing.blocks.find((block) => block.id === inspectedBlockId) ??
    firstAvailableBlock ??
    listing.blocks[0];
  const inspectedBlockSold = inspectedBlock && soldBlockIds.includes(inspectedBlock.id);
  const [customPoints, setCustomPoints] = useState<Position[] | null>(null);
  const [customAreaSqm, setCustomAreaSqm] = useState(0);
  const [drawRestoreKey, setDrawRestoreKey] = useState(0);

  const [offerPrice, setOfferPrice] = useState("");
  const [message, setMessage] = useState("");
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lightboxPhoto, setLightboxPhoto] = useState<{ url: string; alt: string } | null>(null);

  const DRAFT_KEY = `plotph_draft_inquiry_${listing.id}`;

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const draft = JSON.parse(raw);
      if (draft.selectionMode === "blocks" || draft.selectionMode === "custom_draw") {
        setSelectionMode(draft.selectionMode);
      }
      if (Array.isArray(draft.selectedBlockIds)) {
        setSelectedBlockIds(draft.selectedBlockIds);
        setInspectedBlockId(draft.selectedBlockIds.at(-1));
      }
      if (Array.isArray(draft.customPoints) && draft.customPoints.length >= 3) {
        setCustomPoints(draft.customPoints);
        setCustomAreaSqm(Number(draft.customAreaSqm) || 0);
        setDrawRestoreKey((k) => k + 1);
      }
      if (typeof draft.offerPrice === "string") setOfferPrice(draft.offerPrice);
      if (typeof draft.message === "string") setMessage(draft.message);
      if (typeof draft.consent === "boolean") setConsent(draft.consent);
    } catch {
      // Ignore malformed draft
    }
  }, [DRAFT_KEY]);

  useEffect(() => {
    if (!lightboxPhoto) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxPhoto(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxPhoto]);

  const existingBlocks: ExistingBlockFeature[] = useMemo(
    () =>
      listing.blocks.map((b) => ({
        id: b.id,
        label: b.label,
        geojson: b.geojson as Feature<Polygon>,
        areaSqm: b.areaSqm,
        pricePhp: b.pricePhp,
      })),
    [listing.blocks]
  );

  const allowedPolygons = useMemo(
    () =>
      listing.blocks
        .filter((b) => b.saleMode !== "blocks_only" && !soldBlockIds.includes(b.id))
        .map((b) => b.geojson as Feature<Polygon>),
    [listing.blocks, soldBlockIds]
  );
  const canDrawPortions = allowedPolygons.length > 0;

  const overlapsSoldPortion = useMemo(() => {
    if (selectionMode !== "custom_draw" || !customPoints || customPoints.length < 3) return false;
    try {
      const buyerPoly = turf.polygon([closeRing(customPoints)]);
      for (const p of soldPortions) {
        const hit = turf.intersect(turf.featureCollection([buyerPoly, p.geojson as Feature<Polygon>]));
        if (hit && turf.area(hit) > 1) return true;
      }
    } catch {
      return false;
    }
    return false;
  }, [selectionMode, customPoints, soldPortions]);

  const selectedBlocksArea = useMemo(
    () =>
      listing.blocks
        .filter((b) => selectedBlockIds.includes(b.id))
        .reduce((s, b) => s + b.areaSqm, 0),
    [listing.blocks, selectedBlockIds]
  );

  const selectedBlocksPrice = useMemo(
    () =>
      listing.blocks
        .filter((b) => selectedBlockIds.includes(b.id))
        .reduce((s, b) => s + b.pricePhp, 0),
    [listing.blocks, selectedBlockIds]
  );

  const customEstimatedPrice = useMemo(() => {
    if (!customPoints || customPoints.length < 3 || customAreaSqm <= 0) return 0;
    try {
      const buyerPoly = turf.polygon([closeRing(customPoints)]);
      let total = 0;
      for (const b of existingBlocks) {
        const overlap = turf.intersect(turf.featureCollection([buyerPoly, b.geojson]));
        if (overlap && b.areaSqm > 0 && b.pricePhp) {
          const overlapSqm = turf.area(overlap);
          total += (overlapSqm / b.areaSqm) * b.pricePhp;
        }
      }
      return Math.round(total);
    } catch {
      return 0;
    }
  }, [customPoints, customAreaSqm, existingBlocks]);

  const publicPhotos = useMemo(
    () => listing.photos.filter((p) => p.visibility === "public"),
    [listing.photos]
  );

  function toggleBlock(blockId: string) {
    setInspectedBlockId(blockId);
    if (soldBlockIds.includes(blockId)) return;
    setSelectedBlockIds((prev) =>
      prev.includes(blockId) ? prev.filter((id) => id !== blockId) : [...prev, blockId]
    );
  }

  function saveDraftAndRedirectToAuth() {
    try {
      window.sessionStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
          selectionMode,
          selectedBlockIds,
          customPoints,
          customAreaSqm,
          offerPrice,
          message,
          consent,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
    router.push(`/auth?next=/listings/${listing.id}`);
  }

  async function handleSendInquiry(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!viewerUserId) {
      saveDraftAndRedirectToAuth();
      return;
    }

    if (selectionMode === "blocks" && selectedBlockIds.length === 0) {
      setError("Please select at least one land block.");
      return;
    }
    if (selectionMode === "custom_draw" && (!customPoints || customAreaSqm < 10)) {
      setError("Please draw a valid boundary inside the landowner's available land.");
      return;
    }
    if (!consent) {
      setError("Please confirm the inquiry privacy consent checkbox.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          listingId: listing.id,
          selectionMode,
          selectedBlockIds: selectionMode === "blocks" ? selectedBlockIds : [],
          customPoints: selectionMode === "custom_draw" ? customPoints : undefined,
          offerPricePhp: offerPrice ? Number(offerPrice) : undefined,
          message,
          consentAccepted: consent,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not send inquiry.");
      }
      try {
        window.sessionStorage.removeItem(DRAFT_KEY);
      } catch {}
      router.push(`/messages?id=${data.inquiry.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send inquiry.");
      setSubmitting(false);
    }
  }

  const isOwnListing = viewerUserId === listing.ownerId;

  return (
    <div className="relative h-full w-full overflow-hidden">
      <DrawMap
        key={drawRestoreKey}
        edgeToEdge
        heightClass="h-full"
        initialCenter={{ lat: listing.centerLat, lng: listing.centerLng, zoom: 16 }}
        existingBlocks={existingBlocks}
        selectedBlockIds={selectionMode === "blocks" ? selectedBlockIds : []}
        soldBlockIds={soldBlockIds}
        soldPortions={soldPortions}
        onToggleBlock={toggleBlock}
        allowedPolygons={selectionMode === "custom_draw" ? allowedPolygons : undefined}
        initialPoints={selectionMode === "custom_draw" ? customPoints : null}
        mode={selectionMode === "blocks" ? "select_only" : "draw"}
        unit={unit}
        onUnitChange={setUnit}
        onPolygonComplete={(pts, area) => {
          setCustomPoints(pts);
          setCustomAreaSqm(area);
        }}
        topOverlay={
          !canDrawPortions ? (
            <div className="rounded-full border border-[#DCD6C8] bg-white/95 px-4 py-1.5 text-xs font-semibold text-[#184638] shadow-md backdrop-blur">
              Sold by Whole Blocks Only · Select 1 or more blocks
            </div>
          ) : (
            <div className="flex rounded-full border border-[#DCD6C8] bg-white/95 p-1 text-xs font-semibold shadow-md backdrop-blur">
              <button
                type="button"
                onClick={() => setSelectionMode("blocks")}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 ${
                  selectionMode === "blocks" ? "bg-[#184638] text-white shadow-xs" : "text-[#4A5D56]"
                }`}
              >
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                Select Blocks
              </button>
              <button
                type="button"
                onClick={() => setSelectionMode("custom_draw")}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 ${
                  selectionMode === "custom_draw" ? "bg-[#184638] text-white shadow-xs" : "text-[#4A5D56]"
                }`}
              >
                <PenTool className="h-3.5 w-3.5" aria-hidden="true" />
                Draw Custom Area
              </button>
            </div>
          )
        }
        dockExtra={
          !panelOpen ? (
            <button
              type="button"
              onClick={() => setPanelOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#184638] px-3 py-1.5 text-xs font-semibold text-white"
            >
              <PanelRightOpen className="h-3.5 w-3.5" aria-hidden="true" />
              Photos &amp; Offer
            </button>
          ) : null
        }
      />

      {/* Floating Left Panel on Desktop; 50%/100% Draggable Bottom Sheet on Mobile */}
      {panelOpen ? (
        <aside
          aria-label="Listing details and inquiry form"
          style={
            dragDeltaY !== 0
              ? {
                  height:
                    sheetHeight === "full"
                      ? `calc(100% - 0.5rem - ${Math.max(0, dragDeltaY)}px)`
                      : `calc(50% - ${dragDeltaY}px)`,
                }
              : undefined
          }
          className={`absolute bottom-0 left-0 right-0 z-20 flex flex-col overflow-hidden rounded-t-2xl border border-[#DCD6C8] bg-white/95 shadow-2xl backdrop-blur-md sm:bottom-6 sm:left-3 sm:right-auto sm:top-3 sm:h-auto sm:w-full sm:max-w-sm sm:rounded-2xl ${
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

          <div className="flex items-start justify-between gap-2 border-b border-[#DCD6C8] px-4 pb-3 pt-1 sm:p-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#855B10]">
                {listing.barangay ? `${listing.barangay}, ` : ""}
                {listing.cityMunicipality}, {listing.province}
              </p>
              <h1 className="font-display text-lg font-bold text-[#184638]">{listing.title}</h1>
            </div>
            <button
              type="button"
              onClick={() => setPanelOpen(false)}
              aria-label="Hide details panel"
              className="rounded-lg p-1.5 text-[#4A5D56] hover:bg-[#F1EDE4]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div
            onScroll={(e) => {
              if (sheetHeight === "half" && e.currentTarget.scrollTop > 16) {
                setSheetHeight("full");
              }
            }}
            className="flex-1 space-y-4 overflow-y-auto p-4 text-sm"
          >
            <p className="text-xs text-[#4A5D56]">{listing.description}</p>

            {publicPhotos.length > 0 ? (
              <div className="grid grid-cols-2 gap-2">
                {publicPhotos.map((photo) => (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() =>
                      setLightboxPhoto({ url: `/api/media/${photo.objectKey}`, alt: photo.altText })
                    }
                    className="group relative overflow-hidden rounded-xl border border-[#DCD6C8]"
                  >
                    <img src={`/api/media/${photo.objectKey}`} alt={photo.altText} className="h-24 w-full object-cover" />
                    <span className="absolute right-1.5 top-1.5 rounded-full bg-white/90 p-1 text-[#184638] opacity-0 transition-opacity group-hover:opacity-100">
                      <ZoomIn className="h-3 w-3" aria-hidden="true" />
                    </span>
                  </button>
                ))}
              </div>
            ) : null}

            {inspectedBlock ? (
              <details open className="group/blocks rounded-xl border border-[#DCD6C8] bg-[#FAF8F4]">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-3 text-xs font-bold text-[#184638] [&::-webkit-details-marker]:hidden">
                  Available Blocks
                  <span className="flex items-center gap-2 font-medium text-[#4A5D56]">
                    {selectionMode === "blocks" ? `${selectedBlockIds.length} selected` : `${listing.blocks.length} blocks`}
                    <ChevronDown className="size-4 group-open/blocks:rotate-180" aria-hidden="true" />
                  </span>
                </summary>
                <div className="space-y-3 px-3 pb-3">
                  <label className="block space-y-1 text-xs font-semibold text-[#184638]">
                    <span>Block to view</span>
                    <select
                      value={inspectedBlock.id}
                      onChange={(event) => setInspectedBlockId(event.target.value)}
                      className="block min-h-11 w-full rounded-lg border border-[#DCD6C8] bg-white px-2.5 text-sm text-[#16221E]"
                    >
                      {listing.blocks.map((block) => (
                        <option key={block.id} value={block.id}>
                          {block.label}
                          {soldBlockIds.includes(block.id)
                            ? " (sold or reserved)"
                            : selectionMode === "blocks" && selectedBlockIds.includes(block.id)
                              ? " (selected)"
                              : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="space-y-2 rounded-lg border border-[#DCD6C8] bg-white p-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 tabular-nums">
                      <span className="text-[#4A5D56]">{formatArea(inspectedBlock.areaSqm, unit)}</span>
                      <strong className="text-[#16221E]">{formatPhp(inspectedBlock.pricePhp)}</strong>
                    </div>
                    <p className="text-[#4A5D56]">
                      {inspectedBlockSold
                        ? "Sold or reserved"
                        : inspectedBlock.saleMode === "blocks_only"
                          ? "Whole block only"
                          : "Portions available"}
                    </p>
                    {selectionMode === "blocks" && !inspectedBlockSold ? (
                      <label className="flex min-h-11 cursor-pointer items-center gap-2 border-t border-[#DCD6C8] pt-1 font-semibold text-[#184638]">
                        <input
                          type="checkbox"
                          checked={selectedBlockIds.includes(inspectedBlock.id)}
                          onChange={() => toggleBlock(inspectedBlock.id)}
                          className="size-4 accent-[#184638]"
                        />
                        Include {inspectedBlock.label} in offer
                      </label>
                    ) : null}
                  </div>
                </div>
              </details>
            ) : null}

            <div className="space-y-1.5 rounded-xl bg-[#F1EDE4] p-3 text-xs tabular-nums">
              <div className="flex justify-between">
                <span className="font-semibold text-[#4A5D56]">Selected Size</span>
                <span className="font-bold text-[#184638]">
                  {selectionMode === "blocks"
                    ? formatArea(selectedBlocksArea, unit)
                    : customAreaSqm > 0
                    ? formatArea(customAreaSqm, unit)
                    : "Draw inside boundary"}
                </span>
              </div>
              {selectionMode === "blocks" && selectedBlocksPrice > 0 ? (
                <div className="flex justify-between">
                  <span className="font-semibold text-[#4A5D56]">Total Price</span>
                  <span className="font-bold text-[#16221E]">{formatPhp(selectedBlocksPrice)}</span>
                </div>
              ) : null}
              {selectionMode === "custom_draw" && customEstimatedPrice > 0 ? (
                <div className="flex justify-between">
                  <span className="font-semibold text-[#4A5D56]">Estimated Total Price</span>
                  <span className="font-bold text-[#16221E]">{formatPhp(customEstimatedPrice)}</span>
                </div>
              ) : null}
            </div>

            {listing.ownerPhoneNumber ? (
              <div className="rounded-xl border border-[#DCD6C8] bg-[#FAF8F4] p-3 text-xs">
                <p className="font-bold uppercase tracking-wider text-[#855B10]">
                  Direct Inquiries Contact
                </p>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#16221E]">
                    {listing.ownerDisplayName || "Landowner"}
                  </span>
                  <a
                    href={`tel:${listing.ownerPhoneNumber}`}
                    className="inline-flex items-center gap-1 font-bold text-[#184638] underline tabular-nums"
                  >
                    <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                    {listing.ownerPhoneNumber}
                  </a>
                </div>
              </div>
            ) : null}

            {isOwnListing ? (
              <p className="rounded-xl bg-amber-50 p-3 text-xs text-[#92400E]">
                This is your own listing. Inquiries from interested buyers appear in Messages.
              </p>
            ) : (
              <form onSubmit={handleSendInquiry} className="space-y-3">
                <div>
                  <label htmlFor="offer-price" className="block text-xs font-semibold text-[#16221E]">
                    Propose New Price for Negotiation (PHP, Optional)
                  </label>
                  <input
                    id="offer-price"
                    type="number"
                    min="1"
                    value={offerPrice}
                    onChange={(e) => setOfferPrice(e.target.value)}
                    placeholder={
                      selectionMode === "custom_draw" && customEstimatedPrice > 0
                        ? `Estimated: ${customEstimatedPrice}`
                        : selectedBlocksPrice > 0
                        ? `Asking: ${selectedBlocksPrice}`
                        : "e.g. 1250000"
                    }
                    className="mt-1 w-full rounded-xl border border-[#DCD6C8] px-3 py-2 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="inquiry-message" className="block text-xs font-semibold text-[#16221E]">
                    Message to Landowner
                  </label>
                  <textarea
                    id="inquiry-message"
                    required
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Hi, I am interested in this section..."
                    className="mt-1 w-full rounded-xl border border-[#DCD6C8] px-3 py-2 text-xs"
                  />
                </div>
                <label className="flex items-start gap-2 text-[11px] text-[#4A5D56]">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-0.5 h-3.5 w-3.5 rounded border-[#DCD6C8] accent-[#184638]"
                  />
                  <span>
                    I consent to share this inquiry under the{" "}
                    <Link href="/privacy" className="font-semibold text-[#184638] underline">Privacy Policy</Link>.
                  </span>
                </label>
                {overlapsSoldPortion ? (
                  <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-[#B42318]">
                    Your drawn area overlaps a portion that has already been sold or reserved. Please redraw in an available area.
                  </p>
                ) : null}
                {error ? (
                  <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-[#B42318]">
                    {error}
                  </p>
                ) : null}
                {viewerUserId ? (
                  <button
                    type="submit"
                    disabled={submitting || overlapsSoldPortion}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#184638] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#12352A] disabled:opacity-60"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    {submitting ? "Sending..." : "Send Inquiry & Open Chat"}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={saveDraftAndRedirectToAuth}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#184638] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#12352A]"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    Sign In to Send Inquiry
                  </button>
                )}
              </form>
            )}
          </div>
        </aside>
      ) : null}

      {lightboxPhoto ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Enlarged land photo"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setLightboxPhoto(null)}
        >
          <div className="relative max-h-[90vh] max-w-4xl" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setLightboxPhoto(null)}
              aria-label="Close enlarged photo"
              className="absolute -right-2 -top-2 rounded-full bg-white p-2 text-[#16221E] shadow-lg"
            >
              <X className="h-4 w-4" />
            </button>
            <img src={lightboxPhoto.url} alt={lightboxPhoto.alt} className="max-h-[85vh] rounded-2xl object-contain" />
          </div>
        </div>
      ) : null}
    </div>
  );
}
