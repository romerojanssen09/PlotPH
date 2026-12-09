"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Source, Layer } from "react-map-gl/mapbox";
import type { Feature, Polygon, MultiPolygon } from "geojson";
import { createRealtimeClient } from "@neon/realtime/client";
import { Send, MapPin, ExternalLink } from "lucide-react";
import { MapCanvas } from "@/views/map/MapCanvas";
import { formatArea, formatPhp } from "@/lib/geometry";

interface InquirySummary {
  id: string;
  listingId: string;
  listingTitle: string;
  listingCity: string;
  listingProvince: string;
  buyerId: string;
  sellerId: string;
  selectedAreaSqm: number;
  offerPricePhp: number | null;
  originalPricePhp?: number | null;
  status: "open" | "countered" | "accepted" | "declined";
  selectedGeojson: unknown;
}

interface ChatMessage {
  id: string;
  inquiryId: string;
  senderId: string;
  body: string;
  offerPricePhp: number | null;
  createdAt: string;
}

const INQUIRY_STATUS_LABEL: Record<InquirySummary["status"], string> = {
  open: "Open",
  countered: "Counter-offer sent",
  accepted: "Offer Accepted",
  declined: "Offer Declined",
};

export function ChatWorkspace({
  currentUserId,
  initialInquiries,
  initialSelectedId,
  realtimeUrl,
}: {
  currentUserId: string;
  initialInquiries: InquirySummary[];
  initialSelectedId?: string;
  realtimeUrl?: string;
}) {
  const [inquiries, setInquiries] = useState<InquirySummary[]>(initialInquiries);
  const [activeId, setActiveId] = useState<string | null>(
    initialSelectedId || initialInquiries[0]?.id || null
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [listingCenter, setListingCenter] = useState<{ lat: number; lng: number }>({
    lat: 14.5995,
    lng: 120.9842,
  });
  const [body, setBody] = useState("");
  const [counterOffer, setCounterOffer] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [confirmDecision, setConfirmDecision] = useState<"accepted" | "declined" | null>(null);
  const [confirmRelease, setConfirmRelease] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const activeInquiry = inquiries.find((i) => i.id === activeId) ?? null;

  async function loadThread(id: string) {
    const res = await fetch(`/api/inquiries/${id}/messages`);
    if (!res.ok) return;
    const data = await res.json();
    setMessages(data.messages || []);
    if (data.listing) {
      setListingCenter({ lat: data.listing.centerLat, lng: data.listing.centerLng });
    }
    if (data.inquiry) {
      setInquiries((prev) =>
        prev.map((item) => (item.id === id ? { ...item, ...data.inquiry } : item))
      );
    }
    window.dispatchEvent(new Event("plotph:messages-read"));
  }

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  useEffect(() => {
    if (!activeId) return;
    setConfirmDecision(null);
    setConfirmRelease(false);
    setSendError(null);
    let cancelled = false;
    let unsubListener: (() => void) | null = null;
    let subClose: (() => void) | null = null;
    let client: ReturnType<typeof createRealtimeClient> | null = null;

    loadThread(activeId);

    async function connectLive() {
      if (!realtimeUrl) return;
      try {
        const sealRes = await fetch(`/api/inquiries/${activeId}/live`, { method: "POST" });
        if (!sealRes.ok || cancelled) return;
        const sealed = await sealRes.json();
        client = createRealtimeClient({ url: realtimeUrl });
        const sub = client.subscribe<ChatMessage>(sealed);
        subClose = () => sub.unsubscribe();
        unsubListener = sub.onUpdate(() => {
          if (cancelled) return;
          const snap = sub.getSnapshot();
          if (snap.data) {
            setMessages([...snap.data]);
          }
        });
      } catch {
        // Fallback polling below handles continuity silently
      }
    }

    connectLive();
    const timer = setInterval(() => {
      if (!cancelled) loadThread(activeId);
    }, 4000);

    return () => {
      cancelled = true;
      clearInterval(timer);
      unsubListener?.();
      subClose?.();
      client?.close();
    };
  }, [activeId, realtimeUrl]);

  async function sendChat(statusUpdate?: "countered" | "accepted" | "declined" | "open", overrideText?: string) {
    if (!activeId) return;
    setSendError(null);
    const text =
      overrideText?.trim() ||
      body.trim() ||
      (statusUpdate === "accepted"
        ? "Offer accepted."
        : statusUpdate === "declined"
        ? "Offer declined."
        : "");
    if (!text) {
      setSendError("Please write a message before sending.");
      return;
    }

    setSending(true);
    try {
      const res = await fetch(`/api/inquiries/${activeId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          body: text,
          offerPricePhp: counterOffer ? Number(counterOffer) : undefined,
          statusUpdate,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Could not send message. Please try again.");
      }
      setBody("");
      setCounterOffer("");
      setConfirmDecision(null);
      setConfirmRelease(false);
      await loadThread(activeId);
    } catch (err) {
      setSendError(err instanceof Error ? err.message : "Could not send message.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6">
        <h1 className="font-display text-3xl font-bold text-[#184638]">Live Inquiries &amp; Negotiations</h1>
        <p className="text-sm text-[#4A5D56]">
          Every conversation is linked to the exact land blocks or drawn boundary requested.
        </p>
      </div>

      {inquiries.length === 0 ? (
        <div className="rounded-2xl border border-[#DCD6C8] bg-white p-10 text-center space-y-4">
          <p className="text-sm text-[#4A5D56]">
            You have no active inquiries yet. Open any approved land listing to select blocks or draw an offer.
          </p>
          <Link
            href="/explore"
            className="inline-flex items-center gap-2 rounded-xl bg-[#184638] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#12352A]"
          >
            Explore Land Listings
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Inquiry list */}
          <aside className="max-h-60 space-y-2 overflow-y-auto pr-1 lg:col-span-4 lg:max-h-[calc(100vh-14rem)]">
            {inquiries.map((inq) => {
              const isSelected = inq.id === activeId;
              const isOwner = inq.sellerId === currentUserId;
              return (
                <button
                  key={inq.id}
                  type="button"
                  onClick={() => setActiveId(inq.id)}
                  className={`w-full rounded-2xl border p-4 text-left transition-colors ${
                    isSelected
                      ? "border-[#184638] bg-[#184638] text-white"
                      : "border-[#DCD6C8] bg-white text-[#16221E] hover:bg-[#F1EDE4]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider opacity-80">
                      {isOwner ? "Incoming" : "Sent"} · {INQUIRY_STATUS_LABEL[inq.status]}
                    </span>
                    <span className="text-xs font-semibold tabular-nums">
                      {formatArea(inq.selectedAreaSqm)}
                    </span>
                  </div>
                  <p className="mt-1 font-display text-base font-bold">{inq.listingTitle}</p>
                  <p className="text-xs opacity-80">
                    {inq.listingCity}, {inq.listingProvince}
                    {inq.originalPricePhp ? ` · Asking: ${formatPhp(inq.originalPricePhp)}` : ""}
                    {inq.offerPricePhp ? ` · Offer: ${formatPhp(inq.offerPricePhp)}` : ""}
                  </p>
                </button>
              );
            })}
          </aside>

          {/* Right: Linked Parcel Map + Live Chat */}
          {activeInquiry ? (
            <section className="space-y-4 lg:col-span-8">
              <div className="rounded-2xl border border-[#DCD6C8] bg-white p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[#184638]">
                    <MapPin className="h-4 w-4" aria-hidden="true" />
                    <span>Linked Land Boundary ({formatArea(activeInquiry.selectedAreaSqm)})</span>
                    {activeInquiry.originalPricePhp ? (
                      <span className="rounded-full bg-[#FAF8F4] border border-[#DCD6C8] px-2.5 py-0.5 text-xs font-semibold text-[#4A5D56] tabular-nums">
                        Original Price: {formatPhp(activeInquiry.originalPricePhp)}
                      </span>
                    ) : activeInquiry.sellerId === currentUserId && activeInquiry.status === "accepted" ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DCD6C8] bg-[#FAF8F4] px-3 py-2 text-xs">
                      <span className="font-medium text-[#184638]">
                        Reserved for this buyer — currently shown as <strong>Sold</strong> on the listing map.
                      </span>
                      {confirmRelease ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-[#16221E]">Release back to available?</span>
                          <button
                            type="button"
                            onClick={() =>
                              sendChat(
                                "declined",
                                "Reservation released (buyer cancelled) — this land is available again."
                              )
                            }
                            className="rounded-lg bg-[#B42318] px-3 py-1 font-semibold text-white hover:opacity-90"
                          >
                            Yes, Release Land
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRelease(false)}
                            className="rounded-lg border border-[#DCD6C8] bg-white px-3 py-1 font-semibold text-[#16221E]"
                          >
                            Keep Reserved
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmRelease(true)}
                          className="rounded-lg border border-[#B42318] bg-white px-3 py-1.5 font-semibold text-[#B42318] hover:bg-red-50"
                        >
                          Release Reservation (Buyer Cancelled)
                        </button>
                      )}
                    </div>
                  ) : null}
                  </div>
                  <div className="flex items-center gap-3">
                    <Link
                      href={`/listings/${activeInquiry.listingId}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#184638] underline"
                    >
                      View Listing
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </Link>
                    <span className="rounded-full bg-[#F1EDE4] px-3 py-1 text-xs font-bold uppercase text-[#184638]">
                      {INQUIRY_STATUS_LABEL[activeInquiry.status]}
                    </span>
                  </div>
                </div>
                <MapCanvas
                  key={`${activeInquiry.id}-${listingCenter.lat}-${listingCenter.lng}`}
                  heightClass="h-[220px]"
                  initialViewState={{
                    latitude: listingCenter.lat,
                    longitude: listingCenter.lng,
                    zoom: 15,
                  }}
                  fallbackText="Allow interactive maps to view the linked land boundary."
                >
                  {activeInquiry.selectedGeojson ? (
                    <Source
                      id="linked-parcel"
                      type="geojson"
                      data={activeInquiry.selectedGeojson as Feature<Polygon | MultiPolygon>}
                    >
                      <Layer
                        id="linked-parcel-fill"
                        type="fill"
                        paint={{ "fill-color": "#E9BB70", "fill-opacity": 0.45 }}
                      />
                      <Layer
                        id="linked-parcel-line"
                        type="line"
                        paint={{ "line-color": "#184638", "line-width": 3 }}
                      />
                    </Source>
                  ) : null}
                </MapCanvas>
              </div>

              <div className="flex flex-col rounded-2xl border border-[#DCD6C8] bg-white">
                <div
                  aria-live="polite"
                  className="max-h-[340px] space-y-3 overflow-y-auto p-4"
                >
                  {messages.map((m) => {
                    const mine = m.senderId === currentUserId;
                    const senderLabel = mine
                      ? "You"
                      : activeInquiry.sellerId === m.senderId
                      ? "Landowner"
                      : "Buyer";
                    return (
                      <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                        <div
                          className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${
                            mine
                              ? "bg-[#184638] text-white"
                              : "bg-[#F1EDE4] text-[#16221E]"
                          }`}
                        >
                          <div className="mb-1 flex items-center justify-between gap-4 text-[11px] opacity-75">
                            <span className="font-semibold">{senderLabel}</span>
                            <span>{new Date(m.createdAt).toLocaleTimeString("en-PH", { hour: "2-digit", minute: "2-digit" })}</span>
                          </div>
                          {m.offerPricePhp ? (
                            <p className="mb-1 text-xs font-bold uppercase tracking-wider opacity-95 tabular-nums">
                              Offer: {formatPhp(m.offerPricePhp)}
                              {activeInquiry.originalPricePhp ? (
                                <span className="ml-2 font-normal opacity-80">
                                  (Original: {formatPhp(activeInquiry.originalPricePhp)})
                                </span>
                              ) : activeInquiry.sellerId === currentUserId && activeInquiry.status === "accepted" ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DCD6C8] bg-[#FAF8F4] px-3 py-2 text-xs">
                      <span className="font-medium text-[#184638]">
                        Reserved for this buyer — currently shown as <strong>Sold</strong> on the listing map.
                      </span>
                      {confirmRelease ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-[#16221E]">Release back to available?</span>
                          <button
                            type="button"
                            onClick={() =>
                              sendChat(
                                "declined",
                                "Reservation released (buyer cancelled) — this land is available again."
                              )
                            }
                            className="rounded-lg bg-[#B42318] px-3 py-1 font-semibold text-white hover:opacity-90"
                          >
                            Yes, Release Land
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRelease(false)}
                            className="rounded-lg border border-[#DCD6C8] bg-white px-3 py-1 font-semibold text-[#16221E]"
                          >
                            Keep Reserved
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmRelease(true)}
                          className="rounded-lg border border-[#B42318] bg-white px-3 py-1.5 font-semibold text-[#B42318] hover:bg-red-50"
                        >
                          Release Reservation (Buyer Cancelled)
                        </button>
                      )}
                    </div>
                  ) : null}
                            </p>
                          ) : activeInquiry.sellerId === currentUserId && activeInquiry.status === "accepted" ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DCD6C8] bg-[#FAF8F4] px-3 py-2 text-xs">
                      <span className="font-medium text-[#184638]">
                        Reserved for this buyer — currently shown as <strong>Sold</strong> on the listing map.
                      </span>
                      {confirmRelease ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-[#16221E]">Release back to available?</span>
                          <button
                            type="button"
                            onClick={() =>
                              sendChat(
                                "declined",
                                "Reservation released (buyer cancelled) — this land is available again."
                              )
                            }
                            className="rounded-lg bg-[#B42318] px-3 py-1 font-semibold text-white hover:opacity-90"
                          >
                            Yes, Release Land
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRelease(false)}
                            className="rounded-lg border border-[#DCD6C8] bg-white px-3 py-1 font-semibold text-[#16221E]"
                          >
                            Keep Reserved
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmRelease(true)}
                          className="rounded-lg border border-[#B42318] bg-white px-3 py-1.5 font-semibold text-[#B42318] hover:bg-red-50"
                        >
                          Release Reservation (Buyer Cancelled)
                        </button>
                      )}
                    </div>
                  ) : null}
                          <p>{m.body}</p>
                        </div>
                      </div>
                    );
                  })}
                  <div ref={messagesEndRef} />
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendChat();
                  }}
                  className="space-y-3 border-t border-[#DCD6C8] p-4"
                >
                  {sendError ? (
                    <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-[#B42318]">
                      {sendError}
                    </p>
                  ) : null}

                  <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                    <input
                      type="number"
                      min="1"
                      value={counterOffer}
                      onChange={(e) => setCounterOffer(e.target.value)}
                      placeholder="New offer in PHP (optional)"
                      aria-label="New offer amount in PHP"
                      className="w-full rounded-xl border border-[#DCD6C8] px-3 py-2 text-sm tabular-nums sm:w-44"
                    />
                    <input
                      type="text"
                      value={body}
                      onChange={(e) => setBody(e.target.value)}
                      placeholder="Write a message or counter-offer..."
                      aria-label="Chat message"
                      className="w-full min-w-0 flex-1 rounded-xl border border-[#DCD6C8] px-3.5 py-2 text-sm"
                    />
                    <button
                      type="submit"
                      disabled={sending}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#184638] px-4 py-2 text-sm font-semibold text-white hover:bg-[#12352A] disabled:opacity-60 sm:w-auto"
                    >
                      <Send className="h-4 w-4" aria-hidden="true" />
                      {sending ? "Sending..." : "Send"}
                    </button>
                  </div>

                  {activeInquiry.sellerId === currentUserId &&
                  activeInquiry.status !== "accepted" &&
                  activeInquiry.status !== "declined" ? (
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {confirmDecision ? (
                        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-[#F1EDE4] px-3 py-2">
                          <span className="font-semibold text-[#16221E]">
                            Confirm {confirmDecision === "accepted" ? "accepting" : "declining"} this offer?
                          </span>
                          <button
                            type="button"
                            onClick={() => sendChat(confirmDecision)}
                            className="rounded-lg bg-[#184638] px-3 py-1 font-semibold text-white"
                          >
                            Yes, Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDecision(null)}
                            className="rounded-lg border border-[#DCD6C8] bg-white px-3 py-1 font-semibold text-[#16221E]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => setConfirmDecision("accepted")}
                            className="rounded-lg bg-[#166534] px-3 py-1.5 font-semibold text-white hover:opacity-90"
                          >
                            Accept Offer
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDecision("declined")}
                            className="rounded-lg border border-[#B42318] px-3 py-1.5 font-semibold text-[#B42318] hover:bg-red-50"
                          >
                            Decline Offer
                          </button>
                        </>
                      )}
                    </div>
                  ) : activeInquiry.sellerId === currentUserId && activeInquiry.status === "accepted" ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DCD6C8] bg-[#FAF8F4] px-3 py-2 text-xs">
                      <span className="font-medium text-[#184638]">
                        Reserved for this buyer — currently shown as <strong>Sold</strong> on the listing map.
                      </span>
                      {confirmRelease ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-[#16221E]">Release back to available?</span>
                          <button
                            type="button"
                            onClick={() =>
                              sendChat(
                                "declined",
                                "Reservation released (buyer cancelled) — this land is available again."
                              )
                            }
                            className="rounded-lg bg-[#B42318] px-3 py-1 font-semibold text-white hover:opacity-90"
                          >
                            Yes, Release Land
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRelease(false)}
                            className="rounded-lg border border-[#DCD6C8] bg-white px-3 py-1 font-semibold text-[#16221E]"
                          >
                            Keep Reserved
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmRelease(true)}
                          className="rounded-lg border border-[#B42318] bg-white px-3 py-1.5 font-semibold text-[#B42318] hover:bg-red-50"
                        >
                          Release Reservation (Buyer Cancelled)
                        </button>
                      )}
                    </div>
                  ) : null}
                </form>
              </div>
            </section>
          ) : null}
        </div>
      )}
    </div>
  );
}
