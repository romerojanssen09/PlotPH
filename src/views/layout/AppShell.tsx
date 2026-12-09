"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  MapPin,
  PlusSquare,
  MessageSquare,
  ShieldCheck,
  LogOut,
  LogIn,
  Menu,
  X,
  FolderKanban,
  Settings,
} from "lucide-react";
import { BUSINESS_DETAILS } from "@/lib/legal";
import { saveCookieChoice, useCookieChoice } from "@/lib/cookie-preferences";

export interface NavUser {
  userId: string;
  email: string;
  displayName: string;
  role: "user" | "admin";
}

export function AppShell({
  initialUser,
  initialUnreadMessages = 0,
  children,
}: {
  initialUser: NavUser | null;
  initialUnreadMessages?: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<NavUser | null>(initialUser);
  const [unreadMessages, setUnreadMessages] = useState<number>(initialUnreadMessages);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const cookieChoice = useCookieChoice();

  useEffect(() => {
    setUser(initialUser);
  }, [initialUser]);

  useEffect(() => {
    setUnreadMessages(initialUnreadMessages);
  }, [initialUnreadMessages]);

  useEffect(() => {
    if (!user) {
      setUnreadMessages(0);
      return;
    }
    let cancelled = false;
    async function refreshUnread() {
      try {
        const res = await fetch("/api/messages/unread", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled && typeof data.unreadCount === "number") {
          setUnreadMessages(data.unreadCount);
        }
      } catch {
        // ignore transient network errors
      }
    }
    refreshUnread();
    const timer = setInterval(refreshUnread, 15000);
    const onMessagesRead = () => refreshUnread();
    window.addEventListener("plotph:messages-read", onMessagesRead);
    return () => {
      cancelled = true;
      clearInterval(timer);
      window.removeEventListener("plotph:messages-read", onMessagesRead);
    };
  }, [user, pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  async function handleSignOut() {
    const { authClient } = await import("@/lib/auth-client");
    await authClient.signOut();
    setUser(null);
    router.push("/");
    router.refresh();
  }

  const isFullscreenMapRoute =
    pathname === "/explore" ||
    pathname === "/sell" ||
    pathname.startsWith("/listings/") ||
    pathname.endsWith("/edit");
  const navItems = [
    { href: "/explore", label: "Explore Land", icon: MapPin, show: true },
    { href: "/sell", label: "Draw & Sell Land", icon: PlusSquare, show: Boolean(user) },
    { href: "/my-listings", label: "My Listings", icon: FolderKanban, show: Boolean(user) },
    { href: "/messages", label: "Messages", icon: MessageSquare, show: Boolean(user) },
    { href: "/admin", label: "Moderation Review", icon: ShieldCheck, show: user?.role === "admin" },
  ].filter((item) => item.show);

  return (
    <div
      className={`${
        isFullscreenMapRoute ? "h-dvh overflow-hidden" : "min-h-screen"
      } flex flex-col bg-[#FAF8F4] text-[#16221E]`}
    >
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* Public visitors get TopNav; authenticated users & admins get SideNav + compact mobile header */}
      {!user ? (
        <header className="sticky top-0 z-40 border-b border-[#DCD6C8] bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
            <Link href="/" className="flex items-center gap-2.5 font-display text-xl font-bold text-[#184638]">
              <img src="/plotph-mark.svg" alt="PlotPH logo mark" className="h-9 w-9 rounded-lg" />
              <span>PlotPH</span>
            </Link>
            <nav aria-label="Primary navigation" className="flex items-center gap-3 sm:gap-5">
              <Link
                href="/explore"
                className={`text-sm font-medium transition-colors ${
                  pathname === "/explore" ? "text-[#184638] underline underline-offset-4" : "text-[#4A5D56] hover:text-[#184638]"
                }`}
              >
                Explore Land
              </Link>
              <Link
                href="/privacy"
                className="hidden sm:inline text-sm font-medium text-[#4A5D56] hover:text-[#184638]"
              >
                Privacy &amp; Laws
              </Link>
              <Link
                href="/auth"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#184638] px-4 py-2 text-sm font-semibold text-white hover:bg-[#12352A] transition-colors"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                Sign In
              </Link>
            </nav>
          </div>
        </header>
      ) : null}

      <div className={`flex-1 min-h-0 flex ${user ? "flex-col lg:flex-row" : "flex-col"}`}>
        {user ? (
          <>
            {/* Mobile bar for authenticated users */}
            <div className="sticky top-0 z-40 flex items-center justify-between border-b border-[#DCD6C8] bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
              <Link href="/" className="flex items-center gap-2 font-display text-lg font-bold text-[#184638]">
                <img src="/plotph-mark.svg" alt="PlotPH logo mark" className="h-8 w-8 rounded-lg" />
                <span>PlotPH</span>
              </Link>
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-expanded={mobileMenuOpen}
                aria-controls="mobile-workspace-nav"
                aria-label="Toggle workspace navigation"
                className="relative rounded-lg border border-[#DCD6C8] p-2 text-[#184638] hover:bg-[#F1EDE4]"
              >
                {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                {unreadMessages > 0 && !mobileMenuOpen ? (
                  <span className="absolute -right-1.5 -top-1.5 rounded-full bg-[#B42318] px-1.5 py-0.5 text-[10px] font-bold leading-none text-white tabular-nums">
                    {unreadMessages > 99 ? "99+" : unreadMessages}
                  </span>
                ) : null}
              </button>
            </div>

            {mobileMenuOpen ? (
              <div
                onClick={() => setMobileMenuOpen(false)}
                aria-hidden="true"
                className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[1px] lg:hidden"
              />
            ) : null}

            {/* Persistent Sticky SideNav for authenticated users & admin; slide-over drawer on mobile */}
            <aside
              id="mobile-workspace-nav"
              aria-label="Workspace navigation"
              className={`${
                mobileMenuOpen
                  ? "fixed inset-y-0 left-0 z-50 block w-72 max-w-[85vw] overflow-y-auto shadow-2xl"
                  : "hidden"
              } lg:static lg:z-auto lg:block lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:overflow-y-auto lg:shadow-none shrink-0 border-r border-[#DCD6C8] bg-white`}
            >
              <div className="flex h-full flex-col justify-between p-4">
                <div>
                  <Link
                    href="/"
                    className="hidden lg:flex items-center gap-2.5 px-2 py-2 font-display text-xl font-bold text-[#184638]"
                  >
                    <img src="/plotph-mark.svg" alt="PlotPH logo mark" className="h-9 w-9 rounded-lg" />
                    <span>PlotPH</span>
                  </Link>

                  <div className="mt-4 rounded-xl bg-[#F1EDE4] px-3 py-2.5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#4A5D56]">
                      {user.role === "admin" ? "Administrator" : "Member Account"}
                    </p>
                    <p className="truncate text-sm font-semibold text-[#16221E]">{user.displayName}</p>
                    <p className="truncate text-xs text-[#4A5D56]">{user.email}</p>
                  </div>

                  <nav className="mt-5 space-y-1" aria-label="Member and Admin menu">
                    {navItems.map((item) => {
                      const Icon = item.icon;
                      const active = pathname === item.href;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          aria-current={active ? "page" : undefined}
                          onClick={() => setMobileMenuOpen(false)}
                          className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                            active
                              ? "bg-[#184638] text-white"
                              : "text-[#16221E] hover:bg-[#F1EDE4]"
                          }`}
                        >
                          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>{item.label}</span>
                          {item.href === "/messages" && unreadMessages > 0 ? (
                            <span
                              aria-label={`${unreadMessages} unread ${unreadMessages === 1 ? "conversation" : "conversations"}`}
                              className={`ml-auto rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                                active ? "bg-[#E9BB70] text-[#184638]" : "bg-[#B42318] text-white"
                              }`}
                            >
                              {unreadMessages > 99 ? "99+" : unreadMessages}
                            </span>
                          ) : null}
                        </Link>
                      );
                    })}
                  </nav>
                </div>

                <div className="mt-6 space-y-3 border-t border-[#DCD6C8] pt-4">
                  <div className="flex flex-wrap gap-3 px-3 text-xs text-[#4A5D56]">
                    <Link href="/privacy" onClick={() => setMobileMenuOpen(false)} className="hover:text-[#184638] underline">
                      Privacy
                    </Link>
                    <Link href="/terms" onClick={() => setMobileMenuOpen(false)} className="hover:text-[#184638] underline">
                      Terms
                    </Link>
                    <Link href="/cookies" onClick={() => setMobileMenuOpen(false)} className="hover:text-[#184638] underline">
                      Cookies
                    </Link>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="flex flex-1 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-[#B42318] hover:bg-red-50 transition-colors"
                    >
                      <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Sign Out</span>
                    </button>
                    <span className="text-[#DCD6C8]" aria-hidden="true">|</span>
                    <Link
                      href="/settings"
                      onClick={() => setMobileMenuOpen(false)}
                      aria-label="Settings"
                      title="Settings"
                      className={`rounded-lg p-2 transition-colors ${
                        pathname.startsWith("/settings") || pathname === "/account/privacy"
                          ? "bg-[#184638] text-white"
                          : "text-[#4A5D56] hover:bg-[#F1EDE4] hover:text-[#184638]"
                      }`}
                    >
                      <Settings className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            </aside>
          </>
        ) : null}

        <main id="main-content" className={`flex-1 min-w-0 min-h-0 ${isFullscreenMapRoute ? "h-full overflow-hidden" : ""}`}>
          {children}
        </main>
      </div>

      {!user && !isFullscreenMapRoute ? (
        <footer className="border-t border-[#DCD6C8] bg-white px-4 py-8 text-sm text-[#4A5D56] sm:px-6">
          <div className="mx-auto flex max-w-7xl flex-col gap-6 md:flex-row md:items-start md:justify-between">
            <div className="max-w-md space-y-1.5">
              <div className="flex items-center gap-2 font-display text-base font-bold text-[#184638]">
                <img src="/plotph-mark.svg" alt="PlotPH mark" className="h-6 w-6 rounded" />
                <span>{BUSINESS_DETAILS.legalEntity}</span>
              </div>
              <p>{BUSINESS_DETAILS.address}</p>
              <p>
                Support: <a href={`mailto:${BUSINESS_DETAILS.supportEmail}`} className="underline hover:text-[#184638]">{BUSINESS_DETAILS.supportEmail}</a>
                {" · "}
                Privacy: <a href={`mailto:${BUSINESS_DETAILS.privacyEmail}`} className="underline hover:text-[#184638]">{BUSINESS_DETAILS.privacyEmail}</a>
              </p>
              <p className="text-xs text-[#4A5D56]">
                PlotPH is a direct land-listing and inquiry platform, not a licensed real estate brokerage under RA 9646.
              </p>
            </div>
            <nav aria-label="Legal and compliance links" className="flex flex-wrap gap-x-5 gap-y-2 font-medium">
              <Link href="/privacy" className="hover:text-[#184638] underline underline-offset-4">
                Privacy Policy
              </Link>
              <Link href="/terms" className="hover:text-[#184638] underline underline-offset-4">
                Terms of Service
              </Link>
              <Link href="/cookies" className="hover:text-[#184638] underline underline-offset-4">
                Cookie Policy
              </Link>
              <Link href="/account/privacy" className="hover:text-[#184638] underline underline-offset-4">
                Data Deletion &amp; Export
              </Link>
            </nav>
          </div>
        </footer>
      ) : null}

      {cookieChoice === "unset" ? (
        <div
          role="dialog"
          aria-label="Cookie preferences"
          className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-3xl rounded-2xl border border-[#DCD6C8] bg-white p-5 shadow-xl"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="font-display text-base font-bold text-[#184638]">Your Cookie &amp; Map Preferences</p>
              <p className="text-sm text-[#4A5D56]">
                We use essential cookies for sign-in security. Interactive street and satellite maps only load if you allow map services. See our{" "}
                <Link href="/cookies" className="underline font-medium text-[#184638]">
                  Cookie Policy
                </Link>
                .
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <button
                type="button"
                onClick={() => saveCookieChoice("essential")}
                className="rounded-lg border border-[#184638] px-3.5 py-2 text-sm font-semibold text-[#184638] hover:bg-[#F1EDE4]"
              >
                Essential Only
              </button>
              <button
                type="button"
                onClick={() => saveCookieChoice("maps")}
                className="rounded-lg bg-[#184638] px-4 py-2 text-sm font-semibold text-white hover:bg-[#12352A]"
              >
                Allow Interactive Maps
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
