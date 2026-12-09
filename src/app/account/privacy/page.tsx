"use client";

import React, { useEffect, useState } from "react";
import { Download, Trash2, Clock, XCircle, Bell } from "lucide-react";
import { confirmTypeDeleteModal, showToast } from "@/lib/alerts";
import { SettingsShell } from "@/views/layout/SettingsShell";

interface DeletionRequestRecord {
  id: string;
  reason: string | null;
  status: "pending" | "completed" | "declined";
  adminNotes: string | null;
  reviewedAt: string | null;
  userNotifiedAt: string | null;
  createdAt: string;
}

export default function AccountPrivacyPage() {
  const [reason, setReason] = useState("");
  const [request, setRequest] = useState<DeletionRequestRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  async function loadStatus() {
    try {
      const res = await fetch("/api/account/privacy?status=1");
      if (res.ok) {
        const data = await res.json();
        setRequest(data.deletionRequest ?? null);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadStatus();
  }, []);

  async function handleSubmitRequest(e: React.FormEvent) {
    e.preventDefault();

    const confirmed = await confirmTypeDeleteModal();
    if (!confirmed) return;

    setBusy(true);
    try {
      const res = await fetch("/api/account/privacy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason.trim() || undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not submit your request.");

      setRequest(data.deletionRequest);
      setReason("");
      await showToast({
        icon: "success",
        title: "Deletion request sent",
        text: "An administrator will review it and notify you once confirmed.",
      });
    } catch (err) {
      await showToast({
        icon: "error",
        title: "Request failed",
        text: err instanceof Error ? err.message : "Could not submit your request.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleCancelRequest() {
    setBusy(true);
    try {
      const res = await fetch("/api/account/privacy", { method: "DELETE" });
      if (!res.ok) throw new Error("Could not cancel request.");
      setRequest(null);
      await showToast({
        icon: "info",
        title: "Request cancelled",
        text: "Your pending deletion request has been withdrawn.",
      });
    } catch (err) {
      await showToast({
        icon: "error",
        title: "Cancel failed",
        text: err instanceof Error ? err.message : "Could not cancel request.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <SettingsShell>
      <div className="space-y-6">
        <div className="space-y-1">
          <p className="text-xs font-bold uppercase tracking-widest text-[#855B10]">
            Your Privacy Rights (RA 10173)
          </p>
          <h2 className="font-display text-2xl font-bold text-[#184638]">Account Data Export &amp; Deletion</h2>
          <p className="text-sm text-[#4A5D56]">
            Download a copy of your account records or submit a data deletion request for administrator confirmation.
          </p>
        </div>

      {/* Admin Notification Banner when deletion request has been reviewed */}
      {request?.status === "completed" ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-green-300 bg-green-50 p-5 text-sm text-[#166534]"
        >
          <Bell className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-bold">Deletion Confirmed &amp; Completed</p>
            <p>
              An administrator confirmed your data deletion request on{" "}
              {request.reviewedAt ? new Date(request.reviewedAt).toLocaleString("en-PH") : "recently"}. Your profile, listings, and inquiries have been permanently removed.
            </p>
            {request.adminNotes ? <p className="text-xs">Administrator notes: {request.adminNotes}</p> : null}
          </div>
        </div>
      ) : null}

      {request?.status === "declined" ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-[#92400E]"
        >
          <XCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-bold">Deletion Request Update</p>
            <p>Your previous request was declined by an administrator.</p>
            {request.adminNotes ? <p className="text-xs">Reason: {request.adminNotes}</p> : null}
          </div>
        </div>
      ) : null}

      <div className="grid gap-6 md:grid-cols-2">
        {/* Export Card */}
        <section className="flex flex-col justify-between space-y-4 rounded-2xl border border-[#DCD6C8] bg-white p-6">
          <div className="space-y-2">
            <h2 className="font-display text-xl font-bold text-[#184638]">Export Your Data</h2>
            <p className="text-sm text-[#4A5D56]">
              Download a portable copy of your profile details, submitted land listings, inquiries, and chat messages.
            </p>
          </div>
          <div>
            <a
              href="/api/account/privacy"
              className="inline-flex items-center gap-2 rounded-xl bg-[#184638] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#12352A]"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Download My Data
            </a>
          </div>
        </section>

        {/* Request Deletion Card */}
        <section className="space-y-4 rounded-2xl border border-[#DCD6C8] bg-white p-6">
          <div className="space-y-2">
            <h2 className="font-display text-xl font-bold text-[#B42318]">Request Data Deletion</h2>
            <p className="text-sm text-[#4A5D56]">
              For security and active-negotiation integrity, an administrator reviews and confirms all deletion requests before removing your records. You will be notified once confirmed.
            </p>
          </div>

          {loading ? (
            <p className="text-sm text-[#4A5D56]">Checking request status...</p>
          ) : request?.status === "pending" ? (
            <div className="space-y-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm">
              <div className="flex items-center gap-2 font-bold text-[#92400E]">
                <Clock className="h-4 w-4" aria-hidden="true" />
                <span>Pending Administrator Confirmation</span>
              </div>
              <p className="text-xs text-[#92400E]">
                Submitted on {new Date(request.createdAt).toLocaleString("en-PH")}.
                {request.reason ? ` Reason: "${request.reason}"` : ""}
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={handleCancelRequest}
                className="rounded-lg border border-[#92400E] bg-white px-3.5 py-2 text-xs font-semibold text-[#92400E] hover:bg-amber-100 disabled:opacity-60"
              >
                {busy ? "Cancelling..." : "Cancel Deletion Request"}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmitRequest} className="space-y-4">
              <div>
                <label htmlFor="delete-reason" className="block text-sm font-medium text-[#16221E]">
                  Reason for leaving (Optional)
                </label>
                <input
                  id="delete-reason"
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. No longer selling or buying land"
                  className="mt-1 w-full rounded-xl border border-[#DCD6C8] px-3.5 py-2 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-2 rounded-xl bg-[#B42318] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                {busy ? "Submitting..." : "Submit Deletion Request"}
              </button>
            </form>
          )}
        </section>
      </div>
    </div>
    </SettingsShell>
  );
}
