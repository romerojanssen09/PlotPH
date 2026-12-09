"use client";

import React, { useEffect, useRef, useState } from "react";
import Map, {
  ScaleControl,
  type MapProps,
  type MapRef,
} from "react-map-gl/mapbox";
import {
  Layers,
  LocateFixed,
  Loader2,
  Maximize2,
  Minimize2,
  Plus,
  Minus,
  Compass,
} from "lucide-react";
import { saveCookieChoice, useCookieChoice } from "@/lib/cookie-preferences";

export const BACOLOD_CENTER = {
  latitude: 10.6765,
  longitude: 122.9509,
  zoom: 13,
} as const;

function buildGoogleTileStyle(layer: "m" | "y"): MapProps["mapStyle"] {
  return {
    version: 8,
    glyphs: "mapbox://fonts/mapbox/{fontstack}/{range}.pbf",
    sources: {
      "google-tiles": {
        type: "raster",
        tiles: [`https://mt1.google.com/vt/lyrs=${layer}&hl=en&x={x}&y={y}&z={z}&scale=2`],
        tileSize: 256,
        maxzoom: 21,
        attribution: "Map data © Google",
      },
    },
    layers: [{ id: "google-tiles-layer", type: "raster", source: "google-tiles" }],
  };
}

const ROADMAP_STYLE = buildGoogleTileStyle("m");
const HYBRID_STYLE = buildGoogleTileStyle("y");

export function MapCanvas({
  fallbackText,
  heightClass = "h-[calc(100vh-7rem)] min-h-[540px]",
  edgeToEdge = false,
  autoLocate = false,
  flyToTarget,
  fitBoundsTarget,
  onWheelCapture,
  overlay,
  children,
  initialViewState,
  ...props
}: MapProps & {
  fallbackText: string;
  heightClass?: string;
  edgeToEdge?: boolean;
  /** When true, asks browser for current location once to center the map view (never stored). Falls back to Bacolod City. */
  autoLocate?: boolean;
  flyToTarget?: { lat: number; lng: number; zoom?: number; seq: number } | null;
  fitBoundsTarget?: { bounds: [[number, number], [number, number]]; padding?: number; maxZoom?: number; seq: number } | null;
  onWheelCapture?: React.WheelEventHandler<HTMLDivElement>;
  overlay?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const consent = useCookieChoice();
  const token = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;
  const [layerMode, setLayerMode] = useState<"m" | "y">("m");
  const [locating, setLocating] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);
  const mapRef = useRef<MapRef | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  function toggleFullscreen() {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  function requestUserLocation(quiet = false) {
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      if (!quiet) setLocationNotice("Location is unavailable in this browser. Showing Bacolod City.");
      return;
    }
    setLocating(true);
    if (!quiet) setLocationNotice(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        mapRef.current?.flyTo({
          center: [pos.coords.longitude, pos.coords.latitude],
          zoom: 15,
          duration: 900,
        });
      },
      () => {
        setLocating(false);
        if (!quiet) {
          setLocationNotice("Location access was declined. Showing Bacolod City.");
        }
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  }

  useEffect(() => {
    if (autoLocate && consent === "maps" && token) {
      requestUserLocation(true);
    }
  }, [autoLocate, consent, token]);

  useEffect(() => {
    if (!flyToTarget || !mapRef.current) return;
    mapRef.current.flyTo({
      center: [flyToTarget.lng, flyToTarget.lat],
      zoom: flyToTarget.zoom ?? 14,
      duration: 900,
    });
  }, [flyToTarget]);

  useEffect(() => {
    if (!fitBoundsTarget || !mapRef.current) return;
    mapRef.current.fitBounds(fitBoundsTarget.bounds, {
      padding: fitBoundsTarget.padding ?? 120,
      maxZoom: fitBoundsTarget.maxZoom ?? 19,
      duration: 700,
    });
  }, [fitBoundsTarget]);

  if (!token || consent !== "maps") {
    return (
      <div
        className={`flex ${heightClass} w-full items-center justify-center ${
          edgeToEdge ? "" : "rounded-2xl border border-[#DCD6C8]"
        } bg-[#F1EDE4] p-6 text-center`}
      >
        <div className="max-w-md space-y-3 rounded-xl border border-[#DCD6C8] bg-white p-6 shadow-sm">
          <strong className="block font-display text-lg text-[#184638]">
            {token ? "Interactive map is off" : "Map temporarily unavailable"}
          </strong>
          <p className="text-sm text-[#4A5D56]">{fallbackText}</p>
          {token ? (
            <button
              type="button"
              onClick={() => saveCookieChoice("maps")}
              className="rounded-lg bg-[#184638] px-4 py-2 text-sm font-semibold text-white hover:bg-[#12352A]"
            >
              Allow Interactive Maps
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onWheelCapture={onWheelCapture}
      className={`relative ${heightClass} w-full overflow-hidden ${
        edgeToEdge ? "" : "rounded-2xl border border-[#DCD6C8] shadow-sm"
      }`}
    >
      <Map
        ref={mapRef}
        mapboxAccessToken={token}
        mapStyle={layerMode === "m" ? ROADMAP_STYLE : HYBRID_STYLE}
        initialViewState={initialViewState ?? BACOLOD_CENTER}
        renderWorldCopies={false}
        {...props}
      >
        <ScaleControl unit="metric" position="bottom-left" />
        {children}
      </Map>

      {/* Top-Right Ordered Controls: Fullscreen -> Layer -> Plus -> Minus -> Compass -> Current Location */}
      <div className="absolute right-3 top-3 z-20 flex flex-col items-end gap-2">
        {/* 1. Fullscreen */}
        <button
          type="button"
          onClick={toggleFullscreen}
          aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
          title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#DCD6C8] bg-white/95 text-[#184638] shadow-md backdrop-blur hover:bg-[#F1EDE4]"
        >
          {isFullscreen ? (
            <Minimize2 className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Maximize2 className="h-4 w-4" aria-hidden="true" />
          )}
        </button>

        {/* 2. Layer Icon */}
        <button
          type="button"
          onClick={() => setLayerMode((m) => (m === "m" ? "y" : "m"))}
          aria-label={layerMode === "m" ? "Switch to satellite view" : "Switch to street map view"}
          title={layerMode === "m" ? "Satellite View" : "Street View"}
          className={`flex h-9 w-9 items-center justify-center rounded-xl border border-[#DCD6C8] shadow-md backdrop-blur transition-colors ${
            layerMode === "y"
              ? "bg-[#184638] text-white"
              : "bg-white/95 text-[#184638] hover:bg-[#F1EDE4]"
          }`}
        >
          <Layers className="h-4 w-4" aria-hidden="true" />
        </button>

        {/* 3. Plus / Minus / Compass */}
        <div className="flex flex-col overflow-hidden rounded-xl border border-[#DCD6C8] bg-white/95 shadow-md backdrop-blur divide-y divide-[#DCD6C8]">
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn()}
            aria-label="Zoom in"
            title="Zoom in"
            className="flex h-9 w-9 items-center justify-center text-[#184638] hover:bg-[#F1EDE4]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut()}
            aria-label="Zoom out"
            title="Zoom out"
            className="flex h-9 w-9 items-center justify-center text-[#184638] hover:bg-[#F1EDE4]"
          >
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.resetNorthPitch({ duration: 400 })}
            aria-label="Reset map orientation to north"
            title="Reset bearing to north"
            className="flex h-9 w-9 items-center justify-center text-[#184638] hover:bg-[#F1EDE4]"
          >
            <Compass className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* 4. Dot to point current location (changes to spinner when getting location) */}
        <button
          type="button"
          onClick={() => requestUserLocation(false)}
          disabled={locating}
          aria-label="Center map on my current location"
          title="Center map on your current location (not saved)"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#DCD6C8] bg-white/95 text-[#184638] shadow-md backdrop-blur hover:bg-[#F1EDE4] disabled:opacity-80"
        >
          {locating ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <LocateFixed className="h-4 w-4" aria-hidden="true" />
          )}
        </button>

        {locationNotice ? (
          <p
            role="status"
            className="max-w-[220px] rounded-xl border border-[#DCD6C8] bg-white/95 px-3 py-1.5 text-right text-xs font-medium text-[#4A5D56] shadow-sm"
          >
            {locationNotice}
          </p>
        ) : null}
      </div>

      {overlay}
    </div>
  );
}
