"use client";

import React from "react";
import { saveCookieChoice, useCookieChoice } from "@/lib/cookie-preferences";

export default function CookiesPage() {
  const choice = useCookieChoice();

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6">
      <div className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-widest text-[#855B10]">Legal &amp; Compliance</p>
        <h1 className="font-display text-3xl font-bold text-[#184638]">Cookie Policy &amp; Map Preferences</h1>
      </div>

      <section className="space-y-4 rounded-2xl border border-[#DCD6C8] bg-white p-6 text-sm leading-relaxed text-[#16221E]">
        <p>
          PlotPH uses strictly necessary session cookies for authentication and security. We do not use advertising trackers or third-party behavioral analytics.
        </p>
        <p>
          Interactive street and satellite maps load external map tiles only when you explicitly choose <strong>Allow Interactive Maps</strong>.
        </p>

        <div className="rounded-xl bg-[#F1EDE4] p-4">
          <p className="font-semibold text-[#184638]">
            Current preference:{" "}
            <span>
              {choice === "unset"
                ? "Not chosen yet"
                : choice === "maps"
                ? "Interactive maps allowed"
                : "Essential cookies only"}
            </span>
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => saveCookieChoice("essential")}
              className="rounded-lg border border-[#184638] bg-white px-4 py-2 text-xs font-semibold text-[#184638] hover:bg-[#FAF8F4]"
            >
              Essential Cookies Only
            </button>
            <button
              type="button"
              onClick={() => saveCookieChoice("maps")}
              className="rounded-lg bg-[#184638] px-4 py-2 text-xs font-semibold text-white hover:bg-[#12352A]"
            >
              Allow Interactive Maps
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
