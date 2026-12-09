"use client";

import React, { useEffect, useState } from "react";
import { Source, Layer } from "react-map-gl/mapbox";
import type { Feature, Polygon, Position } from "geojson";
import { CheckCircle2, XCircle, Trash2, X, ZoomIn, FileText, Maximize2, Minimize2 } from "lucide-react";
import { MapCanvas } from "@/views/map/MapCanvas";
import { formatArea, formatPhp, getPolygonBounds } from "@/lib/geometry";
import { showToast } from "@/lib/alerts";

interface QueueItem {
  id: string;
  title: string;
  description: string;
  province: string;
  cityMunicipality: string;
  status: "pending" | "approved" | "rejected";
  adminNotes: string | null;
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
    visibility: "public" | "verification";
    altText: string;
  }>;
}

interface DeletionRequestItem {
  id: string;
  userId: string;
  userEmail: string;
  userDisplayName: string;
  reason: string | null;
  status: "pending" | "completed" | "declined";
  adminNotes: string | null;
  createdAt: string | Date;
}

const STATUS_LABELS: Record<QueueItem["status"], string> = {
  pending: "Pending Review",
  approved: "Approved & Live",
  rejected: "Needs Changes",
};

export function AdminConsoleView({
  initialListings,
  initialDeletionRequests,
}: {
  initialListings: QueueItem[];
  initialDeletionRequests: DeletionRequestItem[];
}) {
  const [section, setSection] = useState<"listings" | "deletions">("listings");
  const [listings, setListings] = useState<QueueItem[]>(initialListings);
  const [filter, setFilter] = useState<"pending" | "approved" | "rejected" | "all">("pending");
  const [expandedMap, setExpandedMap] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialListings.find((l) => l.status === "pending")?.id || initialListings[0]?.id || null
  );
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lightboxPhoto, setLightboxPhoto] = useState<{ url: string; alt: string } | null>(null);

  const [deletionRequests, setDeletionRequests] = useState<DeletionRequestItem[]>(initialDeletionRequests);
  const [delNotesById, setDelNotesById] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!lightboxPhoto) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxPhoto(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxPhoto]);

  const filteredListings = listings.filter((l) => (filter === "all" ? true : l.status === filter));
  const activeItem =
    filteredListings.find((l) => l.id === selectedId) || filteredListings[0] || null;

  const pendingListingsCount = listings.filter((l) => l.status === "pending").length;
  const pendingDeletionsCount = deletionRequests.filter((d) => d.status === "pending").length;

  async function moderate(listingId: string, action: "approved" | "rejected") {
    setError(null);
    const notes = (notesById[listingId] || "").trim();
    if (action === "rejected" && notes.length < 3) {
      setError("Please enter a reason before rejecting this listing.");
      return;
    }

    setBusyId(listingId);
    try {
      const res = await fetch("/api/admin/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listingId, action, notes }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Moderation failed.");

      const savedNotes = notes || (action === "approved" ? "Approved and published." : "");
      setListings((prev) =>
        prev.map((item) =>
          item.id === listingId ? { ...item, status: action, adminNotes: savedNotes } : item
        )
      );
      await showToast({
        icon: "success",
        title: action === "approved" ? "Listing approved & published" : "Listing rejected",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setBusyId(null);
    }
  }

  async function processDeletion(requestId: string, action: "completed" | "declined") {
    setError(null);
    const notes = (delNotesById[requestId] || "").trim();
    if (action === "declined" && notes.length < 3) {
      setError("Please enter a reason before declining this deletion request.");
      return;
    }

    setBusyId(requestId);
    try {
      const res = await fetch("/api/admin/deletion-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId, action, notes }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not process request.");

      const savedNotes = notes || (action === "completed" ? "Account data deletion confirmed." : "");
      setDeletionRequests((prev) =>
        prev.map((item) =>
          item.id === requestId ? { ...item, status: action, adminNotes: savedNotes } : item
        )
      );
      await showToast({
        icon: "success",
        title: action === "completed" ? "Deletion confirmed" : "Deletion request declined",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#855B10]">Administrator Console</p>
          <h1 className="font-display text-3xl font-bold text-[#184638]">Moderation &amp; Privacy Requests</h1>
          <p className="text-sm text-[#4A5D56]">
            Verify land boundaries and photos before publishing, and confirm user data deletion requests.
          </p>
        </div>

        <div className="flex rounded-xl border border-[#DCD6C8] bg-[#F1EDE4] p-1 text-sm font-semibold">
          <button
            type="button"
            onClick={() => {
              setSection("listings");
              setError(null);
            }}
            className={`rounded-lg px-4 py-2 ${
              section === "listings" ? "bg-white text-[#184638] shadow-xs" : "text-[#4A5D56]"
            }`}
          >
            Land Queue ({pendingListingsCount})
          </button>
          <button
            type="button"
            onClick={() => {
              setSection("deletions");
              setError(null);
            }}
            className={`rounded-lg px-4 py-2 ${
              section === "deletions" ? "bg-white text-[#184638] shadow-xs" : "text-[#4A5D56]"
            }`}
          >
            Deletion Requests ({pendingDeletionsCount})
          </button>
        </div>
      </div>

      {section === "listings" ? (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Queue List */}
          <aside className="space-y-3 lg:col-span-4">
            <div className="flex flex-wrap gap-1 rounded-xl border border-[#DCD6C8] bg-[#F1EDE4] p-1 text-xs font-semibold">
              {(["pending", "approved", "rejected", "all"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`flex-1 rounded-lg px-2.5 py-1.5 capitalize ${
                    filter === tab ? "bg-white text-[#184638] shadow-xs" : "text-[#4A5D56]"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            {filteredListings.length === 0 ? (
              <div className="rounded-2xl border border-[#DCD6C8] bg-white p-6 text-center text-sm text-[#4A5D56]">
                No listings in this category.
              </div>
            ) : (
              <div className="space-y-2">
                {filteredListings.map((item) => {
                  const selected = activeItem?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(item.id);
                        setError(null);
                      }}
                      className={`w-full rounded-2xl border p-4 text-left transition-colors ${
                        selected
                          ? "border-[#184638] bg-[#184638] text-white"
                          : "border-[#DCD6C8] bg-white text-[#16221E] hover:bg-[#F1EDE4]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-bold uppercase opacity-80">
                        <span>{STATUS_LABELS[item.status]}</span>
                        <span>{item.blocks.length} blocks</span>
                      </div>
                      <p className="mt-1 font-display text-base font-bold">{item.title}</p>
                      <p className="text-xs opacity-80">
                        {item.cityMunicipality}, {item.province}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </aside>

          {/* Right Single Inspector Pane */}
          <section className="lg:col-span-8">
            {activeItem ? (
              <article className="space-y-5 rounded-2xl border border-[#DCD6C8] bg-white p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase text-[#855B10]">
                      {activeItem.cityMunicipality}, {activeItem.province} · {activeItem.blocks.length} blocks ·{" "}
                      {formatArea(activeItem.blocks.reduce((s, b) => s + b.areaSqm, 0))}
                    </p>
                    <h2 className="font-display text-2xl font-bold text-[#184638]">{activeItem.title}</h2>
                    <p className="mt-1 text-sm text-[#4A5D56]">{activeItem.description}</p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${
                      activeItem.status === "approved"
                        ? "bg-green-100 text-[#166534]"
                        : activeItem.status === "rejected"
                        ? "bg-red-100 text-[#B42318]"
                        : "bg-amber-100 text-[#92400E]"
                    }`}
                  >
                    {STATUS_LABELS[activeItem.status]}
                  </span>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#4A5D56]">
                      Boundary Map ({activeItem.blocks.length} {activeItem.blocks.length === 1 ? "block" : "blocks"})
                    </span>
                    <button
                      type="button"
                      onClick={() => setExpandedMap((v) => !v)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD6C8] bg-[#FAF8F4] px-2.5 py-1 text-xs font-semibold text-[#184638] hover:bg-[#F1EDE4]"
                    >
                      {expandedMap ? (
                        <>
                          <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Standard Map
                        </>
                      ) : (
                        <>
                          <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Larger Map
                        </>
                      )}
                    </button>
                  </div>

                  <MapCanvas
                    key={`${activeItem.id}-${expandedMap ? "lg" : "md"}`}
                    heightClass={expandedMap ? "h-[72vh] min-h-[560px]" : "h-[460px]"}
                    initialViewState={(() => {
                      const allPts: Position[] = [];
                      for (const b of activeItem.blocks) {
                        const ring = (b.geojson as Feature<Polygon>)?.geometry?.coordinates?.[0] ?? [];
                        for (const pt of ring) allPts.push(pt);
                      }
                      const bounds = getPolygonBounds(allPts);
                      return bounds
                        ? { bounds, fitBoundsOptions: { padding: 48, maxZoom: 18 } }
                        : {
                            latitude: activeItem.centerLat,
                            longitude: activeItem.centerLng,
                            zoom: 15,
                          };
                    })()}
                    fallbackText="Allow interactive maps to inspect drawn parcel boundaries."
                  >
                    <Source
                      id={`admin-blocks-${activeItem.id}`}
                      type="geojson"
                      data={{
                        type: "FeatureCollection",
                        features: activeItem.blocks.map((b) => ({
                          ...(b.geojson as Feature<Polygon>),
                          properties: { label: b.label },
                        })),
                      }}
                    >
                      <Layer
                        id={`admin-fill-${activeItem.id}`}
                        type="fill"
                        paint={{ "fill-color": "#E9BB70", "fill-opacity": 0.4 }}
                      />
                      <Layer
                        id={`admin-line-${activeItem.id}`}
                        type="line"
                        paint={{ "line-color": "#184638", "line-width": 2.5 }}
                      />
                      <Layer
                        id={`admin-label-${activeItem.id}`}
                        type="symbol"
                        layout={{ "text-field": ["get", "label"], "text-size": 12 }}
                        paint={{ "text-color": "#184638", "text-halo-color": "#FFFFFF", "text-halo-width": 1.5 }}
                      />
                    </Source>
                  </MapCanvas>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  {activeItem.photos.map((p) => {
                    const isDoc = !p.objectKey.endsWith(".webp");
                    if (isDoc) {
                      return (
                        <a
                          key={p.id}
                          href={`/api/media/${p.objectKey}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex flex-col justify-between overflow-hidden rounded-xl border border-[#DCD6C8] bg-[#FAF8F4] hover:bg-[#F1EDE4]"
                        >
                          <div className="flex h-32 flex-col items-center justify-center gap-1.5 px-3 text-center">
                            <FileText className="h-7 w-7 text-[#855B10]" aria-hidden="true" />
                            <span className="text-xs font-semibold text-[#184638] underline">
                              Open Verification Document
                            </span>
                          </div>
                          <p className="bg-[#F1EDE4] px-2.5 py-1 text-[11px] font-semibold text-[#184638]">
                            Private Verification Doc
                          </p>
                        </a>
                      );
                    }
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() =>
                          setLightboxPhoto({ url: `/api/media/${p.objectKey}`, alt: p.altText })
                        }
                        className="group relative overflow-hidden rounded-xl border border-[#DCD6C8] text-left"
                      >
                        <img src={`/api/media/${p.objectKey}`} alt={p.altText} className="h-32 w-full object-cover" />
                        <span className="absolute right-2 top-2 rounded-full bg-white/90 p-1 text-[#184638] opacity-0 transition-opacity group-hover:opacity-100">
                          <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                        <p className="bg-[#F1EDE4] px-2.5 py-1 text-[11px] font-semibold text-[#184638]">
                          {p.visibility === "verification" ? "Private Verification Doc" : "Public Land Photo"}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap gap-2 text-xs text-[#4A5D56] tabular-nums">
                  {activeItem.blocks.map((b) => (
                    <span key={b.id} className="rounded-lg bg-[#F1EDE4] px-2.5 py-1 font-medium text-[#16221E]">
                      {b.label}: {formatArea(b.areaSqm)} · {formatPhp(b.pricePhp)}
                    </span>
                  ))}
                </div>

                <div className="space-y-3 border-t border-[#DCD6C8] pt-4">
                  <label className="block text-sm font-medium text-[#16221E]">
                    Review Notes (optional for approval, required for rejection)
                    <textarea
                      rows={2}
                      value={notesById[activeItem.id] ?? activeItem.adminNotes ?? ""}
                      onChange={(e) => {
                        setNotesById((prev) => ({ ...prev, [activeItem.id]: e.target.value }));
                        if (error) setError(null);
                      }}
                      placeholder="Optional note when approving, or required reason when rejecting..."
                      aria-invalid={Boolean(error)}
                      className={`mt-1 w-full rounded-xl border px-3 py-2 text-sm ${
                        error ? "border-[#B42318] bg-red-50 ring-2 ring-red-200" : "border-[#DCD6C8]"
                      }`}
                    />
                  </label>

                  {error ? (
                    <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm font-medium text-[#B42318]">
                      {error}
                    </p>
                  ) : null}

                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      disabled={busyId === activeItem.id}
                      onClick={() => moderate(activeItem.id, "approved")}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#166534] px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      Approve &amp; Publish
                    </button>
                    <button
                      type="button"
                      disabled={busyId === activeItem.id}
                      onClick={() => moderate(activeItem.id, "rejected")}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#B42318] px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
                    >
                      <XCircle className="h-4 w-4" aria-hidden="true" />
                      Reject with Reason
                    </button>
                  </div>
                </div>
              </article>
            ) : (
              <div className="rounded-2xl border border-[#DCD6C8] bg-white p-10 text-center text-sm text-[#4A5D56]">
                Select a listing from the queue to inspect its boundaries and photos.
              </div>
            )}
          </section>
        </div>
      ) : (
        <section className="space-y-4">
          {error ? (
            <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-[#B42318]">
              {error}
            </p>
          ) : null}

          {deletionRequests.length === 0 ? (
            <div className="rounded-2xl border border-[#DCD6C8] bg-white p-10 text-center text-sm text-[#4A5D56]">
              No data deletion requests have been submitted.
            </div>
          ) : (
            deletionRequests.map((req) => (
              <article key={req.id} className="space-y-4 rounded-2xl border border-[#DCD6C8] bg-white p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase text-[#855B10]">
                      Submitted {new Date(req.createdAt).toLocaleString("en-PH")}
                    </p>
                    <h2 className="font-display text-xl font-bold text-[#184638]">
                      {req.userDisplayName} ({req.userEmail})
                    </h2>
                    {req.reason ? (
                      <p className="mt-1 text-sm text-[#4A5D56]">User reason: &ldquo;{req.reason}&rdquo;</p>
                    ) : null}
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${
                      req.status === "completed"
                        ? "bg-green-100 text-[#166534]"
                        : req.status === "declined"
                        ? "bg-red-100 text-[#B42318]"
                        : "bg-amber-100 text-[#92400E]"
                    }`}
                  >
                    {req.status === "completed"
                      ? "Confirmed & Deleted"
                      : req.status === "declined"
                      ? "Declined"
                      : "Pending Confirmation"}
                  </span>
                </div>

                {req.status === "pending" ? (
                  <div className="space-y-3 border-t border-[#DCD6C8] pt-4">
                    <label className="block text-sm font-medium text-[#16221E]">
                      Confirmation Notes (sent to user notification)
                      <textarea
                        rows={2}
                        value={delNotesById[req.id] ?? ""}
                        onChange={(e) =>
                          setDelNotesById((prev) => ({ ...prev, [req.id]: e.target.value }))
                        }
                        placeholder="e.g. Account records, listings, and inquiries permanently removed."
                        className="mt-1 w-full rounded-xl border border-[#DCD6C8] px-3 py-2 text-sm"
                      />
                    </label>
                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() => processDeletion(req.id, "completed")}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#B42318] px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        Confirm &amp; Delete User Data
                      </button>
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() => processDeletion(req.id, "declined")}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#184638] px-4 py-2 text-sm font-semibold text-[#184638] hover:bg-[#F1EDE4] disabled:opacity-60"
                      >
                        Decline with Notes
                      </button>
                    </div>
                  </div>
                ) : req.adminNotes ? (
                  <p className="rounded-xl bg-[#F1EDE4] p-3 text-sm text-[#16221E]">
                    <strong>Admin Notes:</strong> {req.adminNotes}
                  </p>
                ) : null}
              </article>
            ))
          )}
        </section>
      )}

      {/* Photo Lightbox Modal */}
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
            <img
              src={lightboxPhoto.url}
              alt={lightboxPhoto.alt}
              className="max-h-[85vh] rounded-2xl object-contain"
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
