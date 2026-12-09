"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Save, KeyRound } from "lucide-react";
import { SettingsShell } from "@/views/layout/SettingsShell";
import { showToast } from "@/lib/alerts";

export default function SettingsProfilePage() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/session");
        if (res.ok) {
          const data = await res.json();
          if (data.user) {
            setDisplayName(data.user.displayName || "");
            setPhoneNumber(data.user.phoneNumber || "");
            setEmail(data.user.email || "");
          } else {
            router.push("/auth");
          }
        }
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [router]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName, phoneNumber }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not update profile.");

      await showToast({
        icon: "success",
        title: "Profile updated",
        text: "Your display name and contact number have been saved.",
      });
      router.refresh();
    } catch (err) {
      await showToast({
        icon: "error",
        title: "Update failed",
        text: err instanceof Error ? err.message : "Could not update profile.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      await showToast({
        icon: "error",
        title: "Passwords do not match",
        text: "Please make sure your new password and confirmation match.",
      });
      return;
    }

    setChangingPassword(true);
    try {
      const { authClient } = await import("@/lib/auth-client");
      const res = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: false,
      });
      if (res.error) {
        throw new Error(res.error.message || "Could not update password.");
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      await showToast({
        icon: "success",
        title: "Password updated",
        text: "Your new password is now active.",
      });
    } catch (err) {
      await showToast({
        icon: "error",
        title: "Password update failed",
        text: err instanceof Error ? err.message : "Could not update password.",
      });
    } finally {
      setChangingPassword(false);
    }
  }

  return (
    <SettingsShell>
      <div className="space-y-6">
        <section className="space-y-4 rounded-2xl border border-[#DCD6C8] bg-white p-6">
          <div>
            <h2 className="font-display text-xl font-bold text-[#184638]">Profile Update</h2>
            <p className="text-sm text-[#4A5D56]">
              Update your display name and optional contact number for buyers.
            </p>
          </div>

          {loading ? (
            <p className="text-sm text-[#4A5D56]">Loading profile...</p>
          ) : (
            <form onSubmit={handleSave} className="max-w-md space-y-4">
              <div>
                <label htmlFor="profile-email" className="block text-sm font-medium text-[#16221E]">
                  Email Address
                </label>
                <input
                  id="profile-email"
                  type="email"
                  value={email}
                  disabled
                  className="mt-1 w-full rounded-xl border border-[#DCD6C8] bg-[#F1EDE4] px-3.5 py-2.5 text-sm text-[#4A5D56]"
                />
              </div>

              <div>
                <label htmlFor="profile-name" className="block text-sm font-medium text-[#16221E]">
                  Display Name
                </label>
                <input
                  id="profile-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#DCD6C8] px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label htmlFor="profile-phone" className="block text-sm font-medium text-[#16221E]">
                  Contact Number (Optional)
                </label>
                <input
                  id="profile-phone"
                  type="tel"
                  maxLength={30}
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="e.g. +63 917 123 4567"
                  className="mt-1 w-full rounded-xl border border-[#DCD6C8] px-3.5 py-2.5 text-sm tabular-nums"
                />
                <p className="mt-1 text-xs text-[#4A5D56]">
                  Displayed to buyers on your approved listings for direct inquiries.
                </p>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-[#184638] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#12352A] disabled:opacity-60"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                {saving ? "Saving..." : "Save Profile"}
              </button>
            </form>
          )}
        </section>

        <section className="space-y-4 rounded-2xl border border-[#DCD6C8] bg-white p-6">
          <div>
            <h2 className="font-display text-xl font-bold text-[#184638]">Update Password</h2>
            <p className="text-sm text-[#4A5D56]">
              Choose a strong password with at least 8 characters.
            </p>
          </div>

          <form onSubmit={handleChangePassword} className="max-w-md space-y-4">
            <div>
              <label htmlFor="current-password" className="block text-sm font-medium text-[#16221E]">
                Current Password
              </label>
              <input
                id="current-password"
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#DCD6C8] px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="new-password" className="block text-sm font-medium text-[#16221E]">
                New Password
              </label>
              <input
                id="new-password"
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#DCD6C8] px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="confirm-password" className="block text-sm font-medium text-[#16221E]">
                Confirm New Password
              </label>
              <input
                id="confirm-password"
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#DCD6C8] px-3.5 py-2.5 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={changingPassword}
              className="inline-flex items-center gap-2 rounded-xl border border-[#184638] bg-white px-4 py-2.5 text-sm font-semibold text-[#184638] hover:bg-[#F1EDE4] disabled:opacity-60"
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              {changingPassword ? "Updating..." : "Update Password"}
            </button>
          </form>
        </section>
      </div>
    </SettingsShell>
  );
}
