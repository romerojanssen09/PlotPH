"use client";

import { useEffect } from "react";

let initialized = false;

export function LandingMotion() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let cancelled = false;
    void import("aos")
      .then(({ default: aos }) => {
        if (cancelled) return;
        if (initialized) {
          aos.refreshHard();
        } else {
          aos.init({ once: true, offset: 36 });
          initialized = true;
        }
      })
      .catch(() => {
        // The landing page remains readable if the animation chunk fails.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return null;
}
