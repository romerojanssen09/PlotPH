"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Feature, Polygon, Position } from "geojson";
import { Plus, Trash2, Upload, CheckCircle2, FileText, X, Search, Pencil } from "lucide-react";
import { DrawMap, type ExistingBlockFeature } from "@/views/map/DrawMap";
import { closeRing, formatArea, formatPhp, getPolygonBounds, translatePoints } from "@/lib/geometry";
import { searchPhilippineLocation, type GeocodeResult } from "@/lib/geocode";
import { showToast } from "@/lib/alerts";

interface DraftBlock {
  id: string;
  label: string;
  points: Position[];
  areaSqm: number;
  pricePhp: number;
  pricingMode: "per_block" | "per_sqm";
  saleMode: "blocks_only" | "allow_portions";
  notes: string;
}

interface UploadedPhoto {
  objectKey: string;
  url: string;
  visibility: "public" | "verification";
  altText: string;
  isDocument?: boolean;
  fileName?: string;
}

export interface EditableListingInput {
  id: string;
  title: string;
  description: string;
  province: string;
  cityMunicipality: string;
  barangay: string | null;
  saleMode?: "blocks_only" | "allow_portions";
  pricingMode?: "per_block" | "per_sqm";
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
    objectKey: string;
    visibility: "public" | "verification";
    altText: string;
  }>;
}

export function SellLandView({ initialListing }: { initialListing?: EditableListingInput } = {}) {
  const isEdit = Boolean(initialListing);
  const router = useRouter();
  const [unit, setUnit] = useState<"sqm" | "ha">("sqm");
  const [drawerOpen, setDrawerOpen] = useState(Boolean(initialListing));

  const [title, setTitle] = useState(initialListing?.title ?? "");
  const [province, setProvince] = useState(initialListing?.province ?? "");
  const [cityMunicipality, setCityMunicipality] = useState(initialListing?.cityMunicipality ?? "");
  const [barangay, setBarangay] = useState(initialListing?.barangay ?? "");
  const [saleMode, setSaleMode] = useState<"blocks_only" | "allow_portions">(
    initialListing?.saleMode ?? "allow_portions"
  );
  const [pricingMode, setPricingMode] = useState<"per_block" | "per_sqm">(
    initialListing?.pricingMode ?? "per_block"
  );
  const [description, setDescription] = useState(initialListing?.description ?? "");

  const [currentPoints, setCurrentPoints] = useState<Position[] | null>(null);
  const [currentArea, setCurrentArea] = useState(0);
  const [blockLabel, setBlockLabel] = useState(
    initialListing ? `Block ${initialListing.blocks.length + 1}` : "Block 1"
  );
  const [blockPrice, setBlockPrice] = useState("");
  const [blockNotes, setBlockNotes] = useState("");
  const [blocks, setBlocks] = useState<DraftBlock[]>(() =>
    (initialListing?.blocks ?? []).map((b) => {
      const geom = (b.geojson as Feature<Polygon>)?.geometry;
      const rawRing = geom?.coordinates?.[0] ?? [];
      const pts = rawRing.length > 1 ? rawRing.slice(0, -1) : rawRing;
      return {
        id: b.id,
        label: b.label,
        points: pts,
        areaSqm: b.areaSqm,
        pricePhp: b.pricePhp,
        pricingMode: b.pricingMode ?? initialListing?.pricingMode ?? "per_block",
        saleMode: b.saleMode ?? initialListing?.saleMode ?? "allow_portions",
        notes: b.notes ?? "",
      };
    })
  );
  const [draftSeq, setDraftSeq] = useState(0);
  const [blocksHistory, setBlocksHistory] = useState<DraftBlock[][]>([]);
  const [blocksRedoHistory, setBlocksRedoHistory] = useState<DraftBlock[][]>([]);
  const [fitBoundsTarget, setFitBoundsTarget] = useState<{
    bounds: [[number, number], [number, number]];
    padding?: number;
    maxZoom?: number;
    seq: number;
  } | null>(null);
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [selectedMapBlockIds, setSelectedMapBlockIds] = useState<string[]>([]);
  const selectedBlockRowRef = useRef<HTMLLIElement | null>(null);
  const drawerFormRef = useRef<HTMLFormElement | null>(null);

  function scrollDrawerToElement(el: HTMLElement | null) {
    const form = drawerFormRef.current;
    if (!form || !el) return;
    const formRect = form.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    const targetTop = Math.max(0, form.scrollTop + (elRect.top - formRect.top) - form.clientHeight / 3);
    form.scrollTo({ top: targetTop, behavior: "smooth" });
  }

  useEffect(() => {
    if (!drawerOpen) return;
    const timer = setTimeout(() => {
      scrollDrawerToElement(selectedBlockRowRef.current);
    }, 80);
    return () => clearTimeout(timer);
  }, [drawerOpen]);
  const [editingInitialPoints, setEditingInitialPoints] = useState<Position[] | null>(null);
  const [stampPrice, setStampPrice] = useState("1000");
  const [stampPricingMode, setStampPricingMode] = useState<"per_block" | "per_sqm">("per_sqm");
  const [stampSaleMode, setStampSaleMode] = useState<"blocks_only" | "allow_portions">("allow_portions");
  const [flyToTarget, setFlyToTarget] = useState<{ lat: number; lng: number; zoom?: number; seq: number } | null>(
    initialListing ? { lat: initialListing.centerLat, lng: initialListing.centerLng, zoom: 15, seq: 1 } : null
  );
  const [placeQuery, setPlaceQuery] = useState("");
  const [placeResults, setPlaceResults] = useState<GeocodeResult[]>([]);
  const [searchingPlace, setSearchingPlace] = useState(false);

  const [photos, setPhotos] = useState<UploadedPhoto[]>(() =>
    (initialListing?.photos ?? []).map((p) => ({
      objectKey: p.objectKey,
      url: `/api/media/${p.objectKey}`,
      visibility: p.visibility,
      altText: p.altText,
      isDocument: !p.objectKey.endsWith(".webp"),
    }))
  );
  const [uploading, setUploading] = useState(false);
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorField, setErrorField] = useState<
    "blockPrice" | "blocks" | "title" | "province" | "city" | "description" | "photos" | "consent" | null
  >(null);

  const blockPriceInputRef = useRef<HTMLInputElement | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const descriptionInputRef = useRef<HTMLTextAreaElement | null>(null);
  const photosSectionRef = useRef<HTMLElement | null>(null);
  const consentSectionRef = useRef<HTMLElement | null>(null);

  function setFieldError(
    field: "blockPrice" | "blocks" | "title" | "province" | "city" | "description" | "photos" | "consent",
    msg: string
  ) {
    setErrorField(field);
    setError(msg);
    setDrawerOpen(true);
    setTimeout(() => {
      if (field === "blockPrice") {
        scrollDrawerToElement(blockPriceInputRef.current);
        blockPriceInputRef.current?.focus({ preventScroll: true });
      } else if (field === "title") {
        scrollDrawerToElement(titleInputRef.current);
        titleInputRef.current?.focus({ preventScroll: true });
      } else if (field === "description") {
        scrollDrawerToElement(descriptionInputRef.current);
        descriptionInputRef.current?.focus({ preventScroll: true });
      } else if (field === "photos") {
        scrollDrawerToElement(photosSectionRef.current);
      } else if (field === "consent") {
        scrollDrawerToElement(consentSectionRef.current);
      }
    }, 50);
  }

  const existingBlocks: ExistingBlockFeature[] = blocks
    .filter((b) => b.id !== editingBlockId)
    .map((b) => ({
      id: b.id,
      label: b.label,
      areaSqm: b.areaSqm,
      pricePhp: b.pricePhp,
      geojson: {
        type: "Feature",
        properties: { label: b.label },
        geometry: { type: "Polygon", coordinates: [closeRing(b.points)] },
      } as Feature<Polygon>,
    }));

  function cloneBlocks(list: DraftBlock[]): DraftBlock[] {
    return list.map((b) => ({ ...b, points: b.points.map((pt) => [...pt]) }));
  }

  function pushBlocksSnapshot(snapshot: DraftBlock[]) {
    setBlocksHistory((prev) => [...prev.slice(-19), cloneBlocks(snapshot)]);
    setBlocksRedoHistory([]);
  }

  function applyBlockSnapshot(target: DraftBlock[]) {
    setBlocks(target);
    if (editingBlockId) {
      const updatedEditing = target.find((b) => b.id === editingBlockId);
      if (updatedEditing) {
        setEditingInitialPoints(updatedEditing.points.map((pt) => [...pt]));
        setCurrentPoints(updatedEditing.points.map((pt) => [...pt]));
        setCurrentArea(updatedEditing.areaSqm);
        setDraftSeq((s) => s + 1);
      }
    }
  }

  function handleUndoBlocks() {
    if (blocksHistory.length === 0) return;
    const previous = blocksHistory[blocksHistory.length - 1];
    setBlocksRedoHistory((prev) => [...prev.slice(-19), cloneBlocks(blocks)]);
    setBlocksHistory((prev) => prev.slice(0, -1));
    applyBlockSnapshot(previous);
  }

  function handleRedoBlocks() {
    if (blocksRedoHistory.length === 0) return;
    const next = blocksRedoHistory[blocksRedoHistory.length - 1];
    setBlocksHistory((prev) => [...prev.slice(-19), cloneBlocks(blocks)]);
    setBlocksRedoHistory((prev) => prev.slice(0, -1));
    applyBlockSnapshot(next);
  }

  function handleStartEditBlock(block: DraftBlock) {
    setError(null);
    setErrorField(null);
    const ptsCopy = block.points.map((pt) => [...pt]);
    setEditingBlockId(block.id);
    setEditingInitialPoints(ptsCopy);
    setCurrentPoints(ptsCopy);
    setCurrentArea(block.areaSqm);
    setBlockLabel(block.label);
    setPricingMode(block.pricingMode);
    setSaleMode(block.saleMode);
    setBlockPrice(
      block.pricingMode === "per_sqm"
        ? String(Math.round(block.pricePhp / Math.max(block.areaSqm, 1)))
        : String(block.pricePhp)
    );
    setBlockNotes(block.notes);
    const bounds = getPolygonBounds(ptsCopy);
    if (bounds) {
      setFitBoundsTarget({ bounds, padding: 120, maxZoom: 19, seq: Date.now() });
    }
    setDraftSeq((s) => s + 1);
    setDrawerOpen(false);
  }

  function handleStampBlock(pts: Position[], areaSqm: number) {
    const rawAmount = Number(stampPrice);
    if (!Number.isFinite(rawAmount) || rawAmount <= 0) {
      showToast({
        icon: "warning",
        title: "Enter a default price",
        text: "Set a valid PHP price in the square stamp bar before placing blocks.",
      });
      return;
    }
    const totalPricePhp =
      stampPricingMode === "per_sqm" ? Math.round(areaSqm * rawAmount) : rawAmount;
    const nextIdx = blocks.length + 1;
    const label = `Block ${nextIdx}`;
    pushBlocksSnapshot(blocks);
    setBlocks((prev) => [
      ...prev,
      {
        id: `draft-${Date.now()}-${nextIdx}`,
        label,
        points: pts,
        areaSqm,
        pricePhp: totalPricePhp,
        pricingMode: stampPricingMode,
        saleMode: stampSaleMode,
        notes: "",
      },
    ]);
    setBlockLabel(`Block ${nextIdx + 1}`);
  }

  function handleMoveAllBlocks(deltaLng: number, deltaLat: number, selectedIds?: string[]) {
    pushBlocksSnapshot(blocks);
    setBlocks((prev) =>
      prev.map((b) =>
        !selectedIds || selectedIds.includes(b.id)
          ? {
              ...b,
              points: translatePoints(b.points, deltaLng, deltaLat),
            }
          : b
      )
    );
    if (editingInitialPoints) {
      setEditingInitialPoints((prev) =>
        prev ? translatePoints(prev, deltaLng, deltaLat) : prev
      );
    }
  }

  function handleAddBlock() {
    setError(null);
    setErrorField(null);
    if (!currentPoints || currentArea < 10) {
      setFieldError("blocks", "Please draw and close a valid land block on the map first.");
      return;
    }
    const rawAmount = Number(blockPrice);
    if (!Number.isFinite(rawAmount) || rawAmount <= 0) {
      setFieldError(
        "blockPrice",
        pricingMode === "per_sqm"
          ? "Please enter a valid price per sqm in PHP."
          : "Please enter a valid asking price in PHP for this block."
      );
      return;
    }

    const totalPricePhp =
      pricingMode === "per_sqm" ? Math.round(currentArea * rawAmount) : rawAmount;

    if (editingBlockId) {
      pushBlocksSnapshot(blocks);
      setBlocks((prev) =>
        prev.map((item) =>
          item.id === editingBlockId
            ? {
                ...item,
                label: blockLabel.trim() || item.label,
                points: currentPoints,
                areaSqm: currentArea,
                pricePhp: totalPricePhp,
                pricingMode,
                saleMode,
                notes: blockNotes.trim(),
              }
            : item
        )
      );
      setEditingBlockId(null);
      setEditingInitialPoints(null);
      setCurrentPoints(null);
      setCurrentArea(0);
      setBlockLabel(`Block ${blocks.length + 1}`);
      setBlockPrice("");
      setBlockNotes("");
      setDraftSeq((s) => s + 1);
      return;
    }

    const nextIdx = blocks.length + 1;
    pushBlocksSnapshot(blocks);
    setBlocks((prev) => [
      ...prev,
      {
        id: `draft-${Date.now()}-${nextIdx}`,
        label: blockLabel.trim() || `Block ${nextIdx}`,
        points: currentPoints,
        areaSqm: currentArea,
        pricePhp: totalPricePhp,
        pricingMode,
        saleMode,
        notes: blockNotes.trim(),
      },
    ]);

    setCurrentPoints(null);
    setCurrentArea(0);
    setBlockLabel(`Block ${nextIdx + 1}`);
    setBlockPrice("");
    setBlockNotes("");
    setDraftSeq((s) => s + 1);
  }

  async function optimizePhotoToWebp(file: File): Promise<File> {
    if (!file.type.startsWith("image/") || file.type === "image/webp") return file;
    try {
      const bitmap = await createImageBitmap(file);
      const maxDim = 1600;
      const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return file;
      ctx.drawImage(bitmap, 0, 0, width, height);
      bitmap.close();
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/webp", 0.82)
      );
      if (!blob) return file;
      const baseName = file.name.replace(/\.[^.]+$/, "") || "photo";
      return new File([blob], `${baseName}.webp`, { type: "image/webp" });
    } catch {
      return file;
    }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>, visibility: "public" | "verification") {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    setError(null);
    try {
      for (const rawFile of Array.from(files)) {
        const file = await optimizePhotoToWebp(rawFile);
        const fd = new FormData();
        fd.append("file", file);
        fd.append("visibility", visibility);

        const res = await fetch("/api/uploads", { method: "POST", body: fd });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Photo upload failed.");
        }

        setPhotos((prev) => [
          ...prev,
          {
            objectKey: data.objectKey,
            url: data.url,
            visibility,
            isDocument: Boolean(data.isDocument),
            fileName: file.name,
            altText:
              visibility === "public"
                ? `${title || "Land"} photo ${prev.length + 1}`
                : `${file.name || "Verification document"}`,
          },
        ]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload photo.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setErrorField(null);

    let blocksToSubmit = [...blocks];
    if (currentPoints && currentArea >= 10) {
      const rawAmount = Number(blockPrice);
      if (Number.isFinite(rawAmount) && rawAmount > 0) {
        const totalPricePhp =
          pricingMode === "per_sqm" ? Math.round(currentArea * rawAmount) : rawAmount;
        blocksToSubmit = [
          ...blocksToSubmit,
          {
            id: `draft-${Date.now()}-${blocksToSubmit.length + 1}`,
            label: blockLabel.trim() || `Block ${blocksToSubmit.length + 1}`,
            points: currentPoints,
            areaSqm: currentArea,
            pricePhp: totalPricePhp,
            pricingMode,
            saleMode,
            notes: blockNotes.trim(),
          },
        ];
      } else if (blocksToSubmit.length === 0) {
        setFieldError(
          "blockPrice",
          pricingMode === "per_sqm"
            ? "Please enter a price per sqm (PHP) for your drawn block."
            : "Please enter an asking price (PHP) for your drawn block."
        );
        return;
      }
    }

    if (blocksToSubmit.length === 0) {
      setFieldError("blocks", "Please draw and close at least one land block on the map before submitting.");
      return;
    }
    if (title.trim().length < 4) {
      setFieldError("title", "Listing title must be at least 4 characters.");
      return;
    }
    if (description.trim().length < 10) {
      setFieldError("description", "Please describe the property (at least 10 characters).");
      return;
    }
    if (photos.filter((p) => p.visibility === "public").length === 0) {
      setFieldError("photos", "Please upload at least one public land photo for buyers and reviewers to inspect.");
      return;
    }
    if (!consent) {
      setFieldError("consent", "Please confirm the submission & privacy consent checkbox.");
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = isEdit && initialListing ? `/api/listings/${initialListing.id}` : "/api/listings";
      const method = isEdit ? "PATCH" : "POST";
      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          province,
          cityMunicipality,
          barangay: barangay || undefined,
          saleMode,
          pricingMode,
          description,
          blocks: blocksToSubmit.map((b) => ({
            label: b.label,
            points: b.points,
            pricePhp: b.pricePhp,
            pricingMode: b.pricingMode,
            saleMode: b.saleMode,
            notes: b.notes || undefined,
          })),
          photos: photos.map((p) => ({
            objectKey: p.objectKey,
            visibility: p.visibility,
            altText: p.altText,
          })),
          consentAccepted: consent,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not submit listing.");
      }
      await showToast({
        icon: "success",
        title: isEdit
          ? data.requiresReapproval
            ? "Updated — sent for re-verification"
            : "Listing updated live"
          : "Listing submitted for review",
        text:
          isEdit && !data.requiresReapproval
            ? "Your title, description, or price changes are now live."
            : "An administrator will verify your boundaries and photos shortly.",
      });
      router.push("/my-listings");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed.");
      setSubmitting(false);
    }
  }

  async function handleSearchPlace() {
    if (placeQuery.trim().length < 2) {
      setPlaceResults([]);
      return;
    }
    setSearchingPlace(true);
    try {
      const results = await searchPhilippineLocation(placeQuery);
      setPlaceResults(results);
      if (results.length === 1) {
        jumpToPlace(results[0]);
      }
    } finally {
      setSearchingPlace(false);
    }
  }

  function jumpToPlace(place: GeocodeResult) {
    setFlyToTarget({ lat: place.lat, lng: place.lng, zoom: 15, seq: Date.now() });
    setPlaceResults([]);
    setPlaceQuery(place.label);
  }

  return (
    <div className="relative h-full w-full overflow-hidden">
      <DrawMap
        edgeToEdge
        heightClass="h-full"
        initialCenter={
          initialListing
            ? { lat: initialListing.centerLat, lng: initialListing.centerLng, zoom: 15 }
            : undefined
        }
        flyToTarget={flyToTarget}
        fitBoundsTarget={fitBoundsTarget}
        autoLocate={!isEdit}
        initialPoints={editingInitialPoints ?? undefined}
        draftSeq={draftSeq}
        existingBlocks={existingBlocks}
        enableBoxStamp
        onStampBlock={handleStampBlock}
        onSelectExistingBlock={(blockId) => {
          const found = blocks.find((b) => b.id === blockId);
          if (found) handleStartEditBlock(found);
        }}
        onMoveAllBlocks={handleMoveAllBlocks}
        onMoveSelectionChange={setSelectedMapBlockIds}
        canUndoBlocks={blocksHistory.length > 0}
        onUndoBlocks={handleUndoBlocks}
        canRedoBlocks={blocksRedoHistory.length > 0}
        onRedoBlocks={handleRedoBlocks}
        stampExtra={
          <div className="flex flex-wrap items-center gap-1.5 border-l border-[#DCD6C8] pl-2">
            <div className="flex items-center overflow-hidden rounded-lg border border-[#DCD6C8] bg-white focus-within:border-[#184638] focus-within:ring-2 focus-within:ring-[#184638]/30">
              <span className="pl-2 text-[11px] font-semibold text-[#4A5D56]">₱</span>
              <input
                type="number"
                min="1"
                value={stampPrice}
                onChange={(e) => setStampPrice(e.target.value)}
                aria-label="Default price for stamped blocks"
                className="no-focus-ring w-20 border-0 bg-white px-1.5 py-1 text-xs tabular-nums"
              />
              <div className="flex border-l border-[#DCD6C8] bg-[#F1EDE4] p-0.5 text-[10px] font-bold">
                <button
                  type="button"
                  onClick={() => setStampPricingMode("per_sqm")}
                  className={`rounded px-1.5 py-0.5 ${
                    stampPricingMode === "per_sqm" ? "bg-[#184638] text-white" : "text-[#4A5D56]"
                  }`}
                >
                  /sqm
                </button>
                <button
                  type="button"
                  onClick={() => setStampPricingMode("per_block")}
                  className={`rounded px-1.5 py-0.5 ${
                    stampPricingMode === "per_block" ? "bg-[#184638] text-white" : "text-[#4A5D56]"
                  }`}
                >
                  /blk
                </button>
              </div>
            </div>
            <div className="flex rounded-lg border border-[#DCD6C8] bg-[#F1EDE4] p-0.5 text-[10px] font-bold">
              <button
                type="button"
                onClick={() => setStampSaleMode("allow_portions")}
                className={`rounded px-1.5 py-0.5 ${
                  stampSaleMode === "allow_portions" ? "bg-[#184638] text-white" : "text-[#4A5D56]"
                }`}
              >
                Portions
              </button>
              <button
                type="button"
                onClick={() => setStampSaleMode("blocks_only")}
                className={`rounded px-1.5 py-0.5 ${
                  stampSaleMode === "blocks_only" ? "bg-[#184638] text-white" : "text-[#4A5D56]"
                }`}
              >
                Blocks
              </button>
            </div>
          </div>
        }
        unit={unit}
        onUnitChange={setUnit}
        onPolygonComplete={(pts, area) => {
          setCurrentPoints(pts);
          setCurrentArea(area);
        }}
        topOverlay={
          <div className="relative flex flex-col items-center">
            <div className="flex flex-wrap items-center justify-center gap-2 rounded-full border border-[#DCD6C8] bg-white/95 px-3.5 py-1.5 text-xs shadow-md backdrop-blur">
              <span className="font-bold text-[#184638]">Blocks Added: {blocks.length}</span>
              <span className="text-[#DCD6C8]">|</span>
              <div className="flex items-center gap-1.5">
                <Search className="h-3.5 w-3.5 text-[#4A5D56]" aria-hidden="true" />
                <input
                  type="search"
                  value={placeQuery}
                  onChange={(e) => setPlaceQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleSearchPlace();
                    }
                  }}
                  placeholder="Search city, barangay, or place..."
                  aria-label="Search location on map"
                  className="no-focus-ring w-32 bg-transparent text-xs text-[#16221E] placeholder:text-[#4A5D56] outline-none sm:w-56"
                />
                <button
                  type="button"
                  onClick={handleSearchPlace}
                  disabled={searchingPlace}
                  className="rounded-full bg-[#184638] px-2.5 py-0.5 text-[11px] font-semibold text-white hover:bg-[#12352A] disabled:opacity-60"
                >
                  {searchingPlace ? "..." : "Go"}
                </button>
              </div>
            </div>

            {placeResults.length > 0 ? (
              <ul
                role="listbox"
                aria-label="Location search results"
                className="mt-1.5 w-80 overflow-hidden rounded-xl border border-[#DCD6C8] bg-white shadow-lg"
              >
                {placeResults.map((res) => (
                  <li key={res.id}>
                    <button
                      type="button"
                      onClick={() => jumpToPlace(res)}
                      className="w-full px-3.5 py-2 text-left text-xs text-[#16221E] hover:bg-[#F1EDE4]"
                    >
                      {res.label}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        }
        dockExtra={
          <div className="flex flex-wrap items-center gap-1.5 border-l border-[#DCD6C8] pl-2">
            {currentPoints ? (
              <>
                <input
                  type="text"
                  value={blockLabel}
                  onChange={(e) => setBlockLabel(e.target.value)}
                  placeholder="Block 1"
                  aria-label="Block Name"
                  className="w-24 rounded-lg border border-[#DCD6C8] bg-white px-2 py-1 text-xs"
                />
                <div className="flex items-center overflow-hidden rounded-lg border border-[#DCD6C8] bg-white focus-within:border-[#184638] focus-within:ring-2 focus-within:ring-[#184638]/30">
                  <input
                    type="number"
                    min="1"
                    value={blockPrice}
                    onChange={(e) => {
                      setBlockPrice(e.target.value);
                      if (errorField === "blockPrice") {
                        setErrorField(null);
                        setError(null);
                      }
                    }}
                    placeholder={pricingMode === "per_sqm" ? "Price" : "Total Price"}
                    aria-label={pricingMode === "per_sqm" ? "Price per sqm in PHP" : "Asking Price in PHP"}
                    aria-invalid={errorField === "blockPrice"}
                    className={`no-focus-ring w-24 border-0 px-2 py-1 text-xs tabular-nums ${
                      errorField === "blockPrice" ? "bg-red-50 text-[#B42318]" : "bg-white"
                    }`}
                  />
                  <div className="flex border-l border-[#DCD6C8] bg-[#F1EDE4] p-0.5 text-[10px] font-bold">
                    <button
                      type="button"
                      onClick={() => setPricingMode("per_sqm")}
                      className={`rounded px-1.5 py-0.5 ${
                        pricingMode === "per_sqm" ? "bg-[#184638] text-white" : "text-[#4A5D56]"
                      }`}
                    >
                      /sqm
                    </button>
                    <button
                      type="button"
                      onClick={() => setPricingMode("per_block")}
                      className={`rounded px-1.5 py-0.5 ${
                        pricingMode === "per_block" ? "bg-[#184638] text-white" : "text-[#4A5D56]"
                      }`}
                    >
                      /blk
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleAddBlock}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#184638] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#12352A]"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  {editingBlockId ? "Update Block" : "Add Block"}
                </button>
              </>
            ) : null}

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#184638] bg-[#FAF8F4] px-3 py-1.5 text-xs font-bold text-[#184638] hover:bg-[#F1EDE4]"
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              Details &amp; Submit ({blocks.length})
            </button>
          </div>
        }
      />

      {/* Slide-over Drawer for Blocks List, Property Details, Photos & Submit */}
      {drawerOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Property details and submission"
          className="absolute inset-y-0 right-0 z-30 flex w-full max-w-xl flex-col border-l border-[#DCD6C8] bg-[#FAF8F4] shadow-2xl"
        >
          <div className="flex items-center justify-between border-b border-[#DCD6C8] bg-white px-5 py-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#855B10]">
                {isEdit ? "Edit Listing" : "Sell Land"}
              </p>
              <h1 className="font-display text-xl font-bold text-[#184638]">Property Details &amp; Photos</h1>
            </div>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Back to map"
              className="rounded-lg border border-[#DCD6C8] p-2 text-[#16221E] hover:bg-[#F1EDE4]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form ref={drawerFormRef} onSubmit={handleSubmit} className="flex-1 space-y-6 overflow-y-auto p-5">
            {isEdit ? (
              <p className="rounded-xl border border-[#DCD6C8] bg-white px-4 py-3 text-xs text-[#4A5D56]">
                <strong className="text-[#184638]">Review Policy:</strong> Updates to title, description, or block prices go live immediately. Changes to drawn boundaries, location, or photos/documents require administrator re-verification.
              </p>
            ) : null}
            {currentPoints ? (
              <div
                className={`space-y-2 rounded-xl border p-3.5 text-xs ${
                  errorField === "blockPrice"
                    ? "border-[#B42318] bg-red-50 text-[#B42318]"
                    : "border-amber-200 bg-amber-50 text-[#92400E]"
                }`}
              >
                <p className="font-semibold">
                  Ready to include: <strong>{blockLabel || "Block"}</strong> ({formatArea(currentArea, unit)})
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={blockLabel}
                    onChange={(e) => setBlockLabel(e.target.value)}
                    placeholder="Block Name"
                    aria-label="Current block name"
                    className="w-28 rounded-lg border border-[#DCD6C8] bg-white px-2.5 py-1.5 text-xs text-[#16221E]"
                  />
                  <div
                    className={`flex items-center overflow-hidden rounded-lg border bg-white ${
                      errorField === "blockPrice" ? "border-[#B42318] ring-2 ring-red-300" : "border-[#DCD6C8]"
                    }`}
                  >
                    <input
                      ref={blockPriceInputRef}
                      type="number"
                      min="1"
                      value={blockPrice}
                      onChange={(e) => {
                        setBlockPrice(e.target.value);
                        if (errorField === "blockPrice") {
                          setErrorField(null);
                          setError(null);
                        }
                      }}
                      placeholder={pricingMode === "per_sqm" ? "Price" : "Total Price"}
                      aria-label={pricingMode === "per_sqm" ? "Current block price per sqm in PHP" : "Current block price in PHP"}
                      aria-invalid={errorField === "blockPrice"}
                      className="no-focus-ring w-28 border-0 bg-white px-2.5 py-1.5 text-xs text-[#16221E] tabular-nums"
                    />
                    <div className="flex border-l border-[#DCD6C8] bg-[#F1EDE4] p-0.5 text-[11px] font-bold">
                      <button
                        type="button"
                        onClick={() => setPricingMode("per_sqm")}
                        className={`rounded px-2 py-1 ${
                          pricingMode === "per_sqm" ? "bg-[#184638] text-white" : "text-[#4A5D56]"
                        }`}
                      >
                        /sqm
                      </button>
                      <button
                        type="button"
                        onClick={() => setPricingMode("per_block")}
                        className={`rounded px-2 py-1 ${
                          pricingMode === "per_block" ? "bg-[#184638] text-white" : "text-[#4A5D56]"
                        }`}
                      >
                        /blk
                      </button>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddBlock}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#184638] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#12352A]"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    {editingBlockId ? "Update Block" : "Add Block"}
                  </button>
                </div>
                {errorField === "blockPrice" ? (
                  <p className="font-semibold text-[#B42318]">
                    Required: Enter an asking price in PHP for this block.
                  </p>
                ) : Number(blockPrice) > 0 ? (
                  <p className="text-[11px] font-medium text-[#184638] tabular-nums">
                    {pricingMode === "per_sqm"
                      ? `${formatArea(currentArea, "sqm")} × ${formatPhp(Number(blockPrice))}/sqm = ${formatPhp(
                          Math.round(currentArea * Number(blockPrice))
                        )} total`
                      : `${formatPhp(Number(blockPrice))} total (${formatPhp(
                          Math.round(Number(blockPrice) / Math.max(currentArea, 1))
                        )}/sqm)`}
                  </p>
                ) : null}
              </div>
            ) : null}

            {blocks.length > 0 ? (
              <section className="space-y-3 rounded-2xl border border-[#DCD6C8] bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-[#184638]">Added Blocks ({blocks.length})</h2>
                  <span className="text-[11px] text-[#4A5D56]">Set price &amp; sale type per block</span>
                </div>
                <ul className="divide-y divide-[#DCD6C8]">
                  {blocks.map((b) => {
                    const perSqm = Math.round(b.pricePhp / Math.max(b.areaSqm, 1));
                    const isEditing = editingBlockId === b.id;
                    const isSelectedOnMap = selectedMapBlockIds.includes(b.id);
                    const isHighlighted = isEditing || isSelectedOnMap;
                    return (
                      <li
                        key={b.id}
                        ref={isHighlighted ? selectedBlockRowRef : undefined}
                        className={`space-y-2 py-2.5 text-xs transition-colors ${
                          isHighlighted
                            ? "my-1 rounded-xl border-2 border-[#184638] bg-[#184638]/5 px-3"
                            : ""
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <span className="font-bold text-[#184638]">{b.label}</span>
                            {isEditing ? (
                              <span className="ml-1.5 rounded-full bg-[#E9BB70] px-2 py-0.5 text-[10px] font-bold text-[#184638]">
                                Editing on map
                              </span>
                            ) : isSelectedOnMap ? (
                              <span className="ml-1.5 rounded-full bg-[#184638] px-2 py-0.5 text-[10px] font-bold text-white">
                                Selected on map
                              </span>
                            ) : null}
                            <span className="ml-2 tabular-nums text-[#4A5D56]">{formatArea(b.areaSqm, unit)}</span>
                            <span className="ml-2 font-semibold tabular-nums text-[#16221E]">
                              {formatPhp(b.pricePhp)}
                            </span>
                            <span className="ml-1 text-[11px] text-[#4A5D56] tabular-nums">
                              ({formatPhp(perSqm)}/sqm)
                            </span>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleStartEditBlock(b)}
                              aria-label={`Adjust markers for ${b.label}`}
                              title="Adjust markers & dimensions"
                              className="inline-flex items-center gap-1 rounded-lg border border-[#DCD6C8] bg-[#FAF8F4] px-2 py-1 text-[11px] font-semibold text-[#184638] hover:bg-[#F1EDE4]"
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" />
                              Edit Shape
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                pushBlocksSnapshot(blocks);
                                if (editingBlockId === b.id) {
                                  setEditingBlockId(null);
                                  setEditingInitialPoints(null);
                                  setCurrentPoints(null);
                                  setCurrentArea(0);
                                  setDraftSeq((s) => s + 1);
                                }
                                setBlocks((prev) => prev.filter((item) => item.id !== b.id));
                              }}
                              aria-label={`Remove ${b.label}`}
                              className="rounded p-1 text-[#B42318] hover:bg-red-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <div className="flex items-center overflow-hidden rounded-lg border border-[#DCD6C8] bg-white focus-within:border-[#184638] focus-within:ring-2 focus-within:ring-[#184638]/30">
                            <input
                              type="number"
                              min="1"
                              aria-label={`Edit price for ${b.label}`}
                              value={b.pricingMode === "per_sqm" ? perSqm : b.pricePhp}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                if (!Number.isFinite(val) || val <= 0) return;
                                const nextTotal =
                                  b.pricingMode === "per_sqm" ? Math.round(b.areaSqm * val) : val;
                                setBlocks((prev) =>
                                  prev.map((item) =>
                                    item.id === b.id ? { ...item, pricePhp: nextTotal } : item
                                  )
                                );
                              }}
                              className="no-focus-ring w-24 border-0 bg-white px-2 py-1 text-xs tabular-nums"
                            />
                            <div className="flex border-l border-[#DCD6C8] bg-[#F1EDE4] p-0.5 text-[10px] font-bold">
                              <button
                                type="button"
                                onClick={() =>
                                  setBlocks((prev) =>
                                    prev.map((item) =>
                                      item.id === b.id ? { ...item, pricingMode: "per_sqm" } : item
                                    )
                                  )
                                }
                                className={`rounded px-1.5 py-0.5 ${
                                  b.pricingMode === "per_sqm" ? "bg-[#184638] text-white" : "text-[#4A5D56]"
                                }`}
                              >
                                /sqm
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setBlocks((prev) =>
                                    prev.map((item) =>
                                      item.id === b.id ? { ...item, pricingMode: "per_block" } : item
                                    )
                                  )
                                }
                                className={`rounded px-1.5 py-0.5 ${
                                  b.pricingMode === "per_block" ? "bg-[#184638] text-white" : "text-[#4A5D56]"
                                }`}
                              >
                                /blk
                              </button>
                            </div>
                          </div>

                          <div className="flex rounded-lg border border-[#DCD6C8] bg-[#F1EDE4] p-0.5 text-[10px] font-bold">
                            <button
                              type="button"
                              onClick={() =>
                                setBlocks((prev) =>
                                  prev.map((item) =>
                                    item.id === b.id ? { ...item, saleMode: "allow_portions" } : item
                                  )
                                )
                              }
                              className={`rounded px-2 py-0.5 ${
                                b.saleMode === "allow_portions"
                                  ? "bg-[#184638] text-white"
                                  : "text-[#4A5D56]"
                              }`}
                            >
                              Portions
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setBlocks((prev) =>
                                  prev.map((item) =>
                                    item.id === b.id ? { ...item, saleMode: "blocks_only" } : item
                                  )
                                )
                              }
                              className={`rounded px-2 py-0.5 ${
                                b.saleMode === "blocks_only"
                                  ? "bg-[#184638] text-white"
                                  : "text-[#4A5D56]"
                              }`}
                            >
                              Blocks
                            </button>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ) : null}

            <section className="space-y-3 rounded-2xl border border-[#DCD6C8] bg-white p-4">
              <h2 className="font-display text-lg font-bold text-[#184638]">Property Information</h2>
              <div>
                <label htmlFor="listing-title" className="block text-xs font-semibold text-[#16221E]">
                  Listing Title
                </label>
                <input
                  ref={titleInputRef}
                  id="listing-title"
                  type="text"
                  required
                  value={title}
                  aria-invalid={errorField === "title"}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (errorField === "title") {
                      setErrorField(null);
                      setError(null);
                    }
                  }}
                  placeholder="e.g. Subdivided Residential & Farm Lots"
                  className={`mt-1 w-full rounded-xl border px-3 py-2 text-sm ${
                    errorField === "title"
                      ? "border-[#B42318] bg-red-50 ring-2 ring-red-200"
                      : "border-[#DCD6C8]"
                  }`}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="listing-province" className="block text-xs font-semibold text-[#16221E]">
                    Province
                  </label>
                  <input
                    id="listing-province"
                    type="text"
                    required
                    value={province}
                    onChange={(e) => setProvince(e.target.value)}
                    placeholder="e.g. Negros Occidental"
                    className="mt-1 w-full rounded-xl border border-[#DCD6C8] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="listing-city" className="block text-xs font-semibold text-[#16221E]">
                    City / Municipality
                  </label>
                  <input
                    id="listing-city"
                    type="text"
                    required
                    value={cityMunicipality}
                    onChange={(e) => setCityMunicipality(e.target.value)}
                    placeholder="e.g. Bacolod City"
                    className="mt-1 w-full rounded-xl border border-[#DCD6C8] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="listing-barangay" className="block text-xs font-semibold text-[#16221E]">
                  Barangay (Optional)
                </label>
                <input
                  id="listing-barangay"
                  type="text"
                  value={barangay}
                  onChange={(e) => setBarangay(e.target.value)}
                  placeholder="e.g. Estefania"
                  className="mt-1 w-full rounded-xl border border-[#DCD6C8] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="listing-desc" className="block text-xs font-semibold text-[#16221E]">
                  Land Description
                </label>
                <textarea
                  ref={descriptionInputRef}
                  id="listing-desc"
                  required
                  rows={3}
                  value={description}
                  aria-invalid={errorField === "description"}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    if (errorField === "description") {
                      setErrorField(null);
                      setError(null);
                    }
                  }}
                  placeholder="Road access, terrain, utilities (minimum 10 characters)..."
                  className={`mt-1 w-full rounded-xl border px-3 py-2 text-sm ${
                    errorField === "description"
                      ? "border-[#B42318] bg-red-50 ring-2 ring-red-200"
                      : "border-[#DCD6C8]"
                  }`}
                />
                {errorField === "description" ? (
                  <p className="mt-1 text-xs font-semibold text-[#B42318]">
                    Please describe the property (at least 10 characters).
                  </p>
                ) : null}
              </div>
            </section>

            <section
              ref={photosSectionRef}
              className={`space-y-3 rounded-2xl border p-4 ${
                errorField === "photos" ? "border-[#B42318] bg-red-50/40 ring-2 ring-red-200" : "border-[#DCD6C8] bg-white"
              }`}
            >
              <h2 className="font-display text-lg font-bold text-[#184638]">Land Photos &amp; Verification</h2>
              <p className="text-xs text-[#4A5D56]">
                Photos are automatically optimized, with hidden camera details and GPS location tags removed.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <label
                  className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed p-4 text-center hover:border-[#184638] focus-within:ring-2 focus-within:ring-[#184638] ${
                    errorField === "photos" ? "border-[#B42318] bg-red-50" : "border-[#DCD6C8] bg-[#FAF8F4]"
                  }`}
                >
                  <Upload className="h-5 w-5 text-[#184638]" aria-hidden="true" />
                  <span className="text-xs font-semibold text-[#184638]">Upload Public Photos</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => {
                      if (errorField === "photos") {
                        setErrorField(null);
                        setError(null);
                      }
                      handleFileUpload(e, "public");
                    }}
                    className="sr-only"
                  />
                </label>
                <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-[#DCD6C8] bg-[#FAF8F4] p-4 text-center hover:border-[#184638] focus-within:ring-2 focus-within:ring-[#184638]">
                  <Upload className="h-5 w-5 text-[#855B10]" aria-hidden="true" />
                  <span className="text-xs font-semibold text-[#16221E]">Verification Docs (Opt)</span>
                  <span className="text-[11px] text-[#4A5D56]">PDF, DOC, or Images (Multiple)</span>
                  <input
                    type="file"
                    accept="image/*,.pdf,.doc,.docx,application/pdf"
                    multiple
                    onChange={(e) => handleFileUpload(e, "verification")}
                    className="sr-only"
                  />
                </label>
              </div>
              {uploading ? <p aria-live="polite" className="text-xs font-medium text-[#184638]">Uploading files...</p> : null}
              {photos.length > 0 ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {photos.map((p, idx) => (
                    <div key={p.objectKey} className="space-y-1.5 rounded-xl border border-[#DCD6C8] p-2">
                      {p.isDocument || !p.objectKey.endsWith(".webp") ? (
                        <div className="flex h-24 w-full flex-col items-center justify-center gap-1 rounded-lg bg-[#F1EDE4] px-2 text-center">
                          <FileText className="h-6 w-6 text-[#855B10]" aria-hidden="true" />
                          <span className="max-w-full truncate text-[11px] font-semibold text-[#16221E]">
                            {p.fileName || p.altText}
                          </span>
                        </div>
                      ) : (
                        <img src={p.url} alt={p.altText} className="h-24 w-full rounded-lg object-cover" />
                      )}
                      <div className="flex justify-between text-[11px]">
                        <span className="font-semibold text-[#184638]">{p.visibility === "public" ? "Public" : "Verification"}</span>
                        <button type="button" onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))} className="text-[#B42318]">
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </section>

            <section
              ref={consentSectionRef}
              className={`space-y-3 rounded-2xl border p-4 ${
                errorField === "consent" ? "border-[#B42318] bg-red-50/40 ring-2 ring-red-200" : "border-[#DCD6C8] bg-white"
              }`}
            >
              <label className="flex items-start gap-2.5 text-xs text-[#4A5D56]">
                <input
                  type="checkbox"
                  checked={consent}
                  aria-invalid={errorField === "consent"}
                  onChange={(e) => {
                    setConsent(e.target.checked);
                    if (errorField === "consent") {
                      setErrorField(null);
                      setError(null);
                    }
                  }}
                  className={`mt-0.5 h-4 w-4 rounded accent-[#184638] ${
                    errorField === "consent" ? "ring-2 ring-[#B42318]" : "border-[#DCD6C8]"
                  }`}
                />
                <span>
                  I confirm that the drawn boundaries and photos are accurate and consent under the{" "}
                  <Link href="/terms" className="font-semibold text-[#184638] underline">Terms</Link> and{" "}
                  <Link href="/privacy" className="font-semibold text-[#184638] underline">Privacy Policy</Link>.
                </span>
              </label>

              {error ? (
                <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-[#B42318]">
                  {error}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={submitting || uploading}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#184638] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#12352A] disabled:opacity-60"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                {submitting ? "Saving..." : isEdit ? "Save Listing Changes" : "Submit Land for Admin Review"}
              </button>
            </section>
          </form>
        </div>
      ) : null}
    </div>
  );
}
