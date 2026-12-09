"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Source, Layer, Marker, type MapMouseEvent } from "react-map-gl/mapbox";
import type { Feature, Polygon, MultiPolygon, Position } from "geojson";
import { Undo2, Redo2, Trash2, Scissors, CheckCircle2, AlertTriangle, LocateFixed, Loader2, Square, PenTool, Move, Magnet } from "lucide-react";
import { MapCanvas } from "./MapCanvas";
import {
  checkBoundaryExceed,
  chooseSmartSegmentResize,
  closeRing,
  createBoxPolygonAt,
  formatArea,
  getPolygonCentroid,
  measureSegments,
  snapBoxCenterToExisting,
  totalPerimeterMeters,
  translatePoints,
  validateLotPolygon,
} from "@/lib/geometry";

export interface ExistingBlockFeature {
  id: string;
  label: string;
  geojson: Feature<Polygon>;
  areaSqm: number;
  pricePhp?: number;
}

interface DrawMapProps {
  initialCenter?: { lat: number; lng: number; zoom?: number };
  flyToTarget?: { lat: number; lng: number; zoom?: number; seq: number } | null;
  fitBoundsTarget?: { bounds: [[number, number], [number, number]]; padding?: number; maxZoom?: number; seq: number } | null;
  autoLocate?: boolean;
  existingBlocks?: ExistingBlockFeature[];
  selectedBlockIds?: string[];
  soldBlockIds?: string[];
  soldPortions?: Array<{ id: string; geojson: unknown; areaSqm: number }>;
  onToggleBlock?: (blockId: string) => void;
  allowedPolygons?: Feature<Polygon>[];
  initialPoints?: Position[] | null;
  draftSeq?: number;
  onPolygonComplete?: (points: Position[] | null, areaSqm: number) => void;
  mode?: "draw" | "select_only";
  unit?: "sqm" | "ha";
  onUnitChange?: (unit: "sqm" | "ha") => void;
  heightClass?: string;
  edgeToEdge?: boolean;
  /** Optional FigJam-style floating controls rendered inside the top or bottom dock */
  topOverlay?: React.ReactNode;
  dockExtra?: React.ReactNode;
  enableBoxStamp?: boolean;
  onStampBlock?: (points: Position[], areaSqm: number) => void;
  onSelectExistingBlock?: (blockId: string) => void;
  onMoveAllBlocks?: (deltaLng: number, deltaLat: number, selectedIds?: string[]) => void;
  onMoveSelectionChange?: (selectedIds: string[]) => void;
  canUndoBlocks?: boolean;
  onUndoBlocks?: () => void;
  canRedoBlocks?: boolean;
  onRedoBlocks?: () => void;
  stampExtra?: React.ReactNode;
}

export function DrawMap({
  initialCenter = { lat: 10.6765, lng: 122.9509, zoom: 13 },
  flyToTarget,
  fitBoundsTarget,
  autoLocate = false,
  existingBlocks = [],
  selectedBlockIds = [],
  soldBlockIds = [],
  soldPortions = [],
  onToggleBlock,
  allowedPolygons,
  initialPoints,
  draftSeq,
  onPolygonComplete,
  mode = "draw",
  unit = "sqm",
  onUnitChange,
  heightClass = "h-[calc(100vh-7rem)] min-h-[560px]",
  edgeToEdge = false,
  topOverlay,
  dockExtra,
  enableBoxStamp = false,
  onStampBlock,
  onSelectExistingBlock,
  onMoveAllBlocks,
  onMoveSelectionChange,
  canUndoBlocks = false,
  onUndoBlocks,
  canRedoBlocks = false,
  onRedoBlocks,
  stampExtra,
}: DrawMapProps) {
  const [points, setPoints] = useState<Position[]>(() => initialPoints ?? []);
  const [closed, setClosed] = useState(() => Boolean(initialPoints && initialPoints.length >= 3));
  const [drawTool, setDrawTool] = useState<"polygon" | "stamp" | "move_all">("polygon");
  const [stampSizeMode, setStampSizeMode] = useState<"area" | "dimensions">("area");
  const [stampAreaInput, setStampAreaInput] = useState("100");
  const [stampWidthInput, setStampWidthInput] = useState("10");
  const [stampLengthInput, setStampLengthInput] = useState("10");
  const [stampRotationDeg, setStampRotationDeg] = useState(0);
  const [stampSnap, setStampSnap] = useState(true);
  const [hoverLngLat, setHoverLngLat] = useState<Position | null>(null);
  const [moveAllDelta, setMoveAllDelta] = useState<[number, number]>([0, 0]);
  const [moveSelectedIds, setMoveSelectedIds] = useState<string[]>([]);
  const [dragBlockStart, setDragBlockStart] = useState<Position | null>(null);
  const [hoveringSelectedBlock, setHoveringSelectedBlock] = useState(false);
  const [pointsHistory, setPointsHistory] = useState<Array<{ points: Position[]; closed: boolean }>>([]);
  const [pointsRedoStack, setPointsRedoStack] = useState<Array<{ points: Position[]; closed: boolean }>>([]);
  const justDraggedBlockRef = useRef(false);
  const moveAllDeltaRef = useRef<[number, number]>([0, 0]);
  const moveSelectedIdsRef = useRef<string[]>([]);
  moveAllDeltaRef.current = moveAllDelta;
  moveSelectedIdsRef.current = moveSelectedIds;
  const [editingSegIdx, setEditingSegIdx] = useState<number | null>(null);
  const [segMetersInput, setSegMetersInput] = useState("");
  const [markingGps, setMarkingGps] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [gpsFlyTarget, setGpsFlyTarget] = useState<{ lat: number; lng: number; zoom?: number; seq: number } | null>(null);

  useEffect(() => {
    onMoveSelectionChange?.(drawTool === "move_all" ? moveSelectedIds : []);
  }, [drawTool, moveSelectedIds, onMoveSelectionChange]);

  useEffect(() => {
    if (!dragBlockStart) return;
    function commitOnWindowMouseUp() {
      const [dLng, dLat] = moveAllDeltaRef.current;
      if (dLng !== 0 || dLat !== 0) {
        onMoveAllBlocks?.(dLng, dLat, moveSelectedIdsRef.current);
      }
      setDragBlockStart(null);
      setMoveAllDelta([0, 0]);
    }
    window.addEventListener("mouseup", commitOnWindowMouseUp);
    return () => window.removeEventListener("mouseup", commitOnWindowMouseUp);
  }, [dragBlockStart, onMoveAllBlocks]);

  useEffect(() => {
    if (draftSeq === undefined) return;
    setPoints(initialPoints ?? []);
    setClosed(Boolean(initialPoints && initialPoints.length >= 3));
    setPointsHistory([]);
    setPointsRedoStack([]);
    setEditingSegIdx(null);
    if (initialPoints && initialPoints.length >= 3) {
      setDrawTool("polygon");
    }
  }, [draftSeq, initialPoints]);

  useEffect(() => {
    if (mode !== "draw") return;
    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (isTyping) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        if ((points.length > 0 || pointsHistory.length > 0) && drawTool !== "move_all") {
          handleUndo();
        } else if (canUndoBlocks) {
          onUndoBlocks?.();
        }
        return;
      }

      if (
        (e.ctrlKey || e.metaKey) &&
        (e.key.toLowerCase() === "y" || (e.shiftKey && e.key.toLowerCase() === "z"))
      ) {
        e.preventDefault();
        if (pointsRedoStack.length > 0 && drawTool !== "move_all") {
          handleRedoPoints();
        } else if (canRedoBlocks) {
          onRedoBlocks?.();
        }
        return;
      }

      if (enableBoxStamp && drawTool === "stamp") {
        if (e.key === "[" || e.key.toLowerCase() === "q") {
          e.preventDefault();
          setStampRotationDeg((d) => (d - 5 + 360) % 360);
        } else if (e.key === "]" || e.key.toLowerCase() === "e") {
          e.preventDefault();
          setStampRotationDeg((d) => (d + 5) % 360);
        }
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mode, points.length, pointsHistory.length, closed, drawTool, canUndoBlocks, onUndoBlocks, canRedoBlocks, onRedoBlocks, pointsRedoStack.length, enableBoxStamp]);

  const segments = useMemo(() => measureSegments(points, closed), [points, closed]);
  const perimeterM = useMemo(() => totalPerimeterMeters(points, closed), [points, closed]);

  const validation = useMemo(() => {
    if (!closed || points.length < 3) return null;
    return validateLotPolygon(points);
  }, [closed, points]);

  const reservedPolygons = useMemo<Feature<Polygon>[]>(() => {
    const soldBlocks = existingBlocks
      .filter((b) => soldBlockIds.includes(b.id))
      .map((b) => b.geojson);
    const soldCustom = soldPortions.map((p) => p.geojson as Feature<Polygon>);
    return [...soldBlocks, ...soldCustom];
  }, [existingBlocks, soldBlockIds, soldPortions]);

  const exceedInfo = useMemo(() => {
    if (!allowedPolygons || !validation?.valid || !validation.polygon) return null;
    return checkBoundaryExceed(validation.polygon, allowedPolygons, reservedPolygons);
  }, [allowedPolygons, validation, reservedPolygons]);

  const draftLineGeoJson = useMemo(() => {
    if (points.length < 2) return null;
    const coords = closed && points.length >= 3 ? closeRing(points) : points;
    return {
      type: "Feature" as const,
      properties: {},
      geometry: {
        type: "LineString" as const,
        coordinates: coords,
      },
    };
  }, [points, closed]);

  const draftFillGeoJson = useMemo(() => {
    if (!closed || points.length < 3) return null;
    return {
      type: "Feature" as const,
      properties: {},
      geometry: {
        type: "Polygon" as const,
        coordinates: [closeRing(points)],
      },
    };
  }, [points, closed]);

  const existingBlocksCollection = useMemo(() => {
    const [dLng, dLat] = moveAllDelta;
    const isMoveMode = mode === "draw" && drawTool === "move_all";
    return {
      type: "FeatureCollection" as const,
      features: existingBlocks.map((b) => {
        const isSold = soldBlockIds.includes(b.id);
        const isSelectedForMove = isMoveMode && moveSelectedIds.includes(b.id);
        const ring = b.geojson.geometry.coordinates[0] ?? [];
        const shiftedRing =
          isSelectedForMove && (dLng !== 0 || dLat !== 0)
            ? translatePoints(ring, dLng, dLat)
            : ring;
        return {
          ...b.geojson,
          geometry: {
            ...b.geojson.geometry,
            coordinates: [shiftedRing],
          },
          properties: {
            id: b.id,
            label: isSold ? `${b.label} · Sold` : b.label,
            sold: isSold,
            selected: !isSold && (isMoveMode ? isSelectedForMove : selectedBlockIds.includes(b.id)),
          },
        };
      }),
    };
  }, [existingBlocks, selectedBlockIds, soldBlockIds, moveAllDelta, mode, drawTool, moveSelectedIds]);

  const soldPortionsCollection = useMemo(() => {
    return {
      type: "FeatureCollection" as const,
      features: soldPortions.map((p) => ({
        ...(p.geojson as Feature<Polygon>),
        properties: {
          id: p.id,
          label: `Sold (${formatArea(p.areaSqm, unit)})`,
        },
      })),
    };
  }, [soldPortions, unit]);

  const stampDims = useMemo(() => {
    if (stampSizeMode === "area") {
      const area = Math.max(Number(stampAreaInput) || 0, 10);
      const side = Math.sqrt(area);
      return { widthM: side, lengthM: side, areaSqm: area };
    }
    const w = Math.max(Number(stampWidthInput) || 0, 2);
    const l = Math.max(Number(stampLengthInput) || 0, 2);
    return { widthM: w, lengthM: l, areaSqm: w * l };
  }, [stampSizeMode, stampAreaInput, stampWidthInput, stampLengthInput]);

  const stampPreview = useMemo(() => {
    if (mode !== "draw" || !enableBoxStamp || drawTool !== "stamp" || !hoverLngLat) {
      return null;
    }
    const existingPolys = existingBlocks.map((b) => (b.geojson.geometry.coordinates[0] ?? []).slice(0, -1));
    if (closed && points.length >= 3) {
      existingPolys.push(points);
    }
    const snapResult = stampSnap
      ? snapBoxCenterToExisting(
          hoverLngLat,
          stampDims.widthM,
          stampDims.lengthM,
          existingPolys,
          stampRotationDeg
        )
      : { center: hoverLngLat, snapped: false };
    const boxPts = createBoxPolygonAt(snapResult.center, stampDims.widthM, stampDims.lengthM, stampRotationDeg);
    const geojson: Feature<Polygon> = {
      type: "Feature",
      properties: {},
      geometry: {
        type: "Polygon",
        coordinates: [closeRing(boxPts)],
      },
    };
    return {
      center: snapResult.center,
      points: boxPts,
      snapped: snapResult.snapped,
      geojson,
    };
  }, [mode, enableBoxStamp, drawTool, hoverLngLat, existingBlocks, closed, points, stampSnap, stampDims, stampRotationDeg]);

  const activeBlockCentroid = useMemo(() => {
    if (!closed || points.length < 3) return null;
    return getPolygonCentroid(points);
  }, [closed, points]);

  const allBlocksCentroid = useMemo(() => {
    const allPts: Position[] = [];
    for (const b of existingBlocks) {
      if (drawTool === "move_all" && !moveSelectedIds.includes(b.id)) continue;
      const ring = b.geojson.geometry.coordinates[0] ?? [];
      for (const pt of ring.slice(0, -1)) {
        allPts.push(pt);
      }
    }
    if (closed && points.length >= 3) {
      for (const pt of points) {
        allPts.push(pt);
      }
    }
    if (allPts.length === 0) return null;
    return getPolygonCentroid(allPts);
  }, [existingBlocks, closed, points, drawTool, moveSelectedIds]);

  function finishPolygon(nextPoints: Position[]) {
    const check = validateLotPolygon(nextPoints);
    setClosed(true);
    if (!check.valid || !check.polygon) {
      onPolygonComplete?.(null, 0);
      return;
    }
    if (allowedPolygons) {
      const exceed = checkBoundaryExceed(check.polygon, allowedPolygons, reservedPolygons);
      if (exceed.exceeds) {
        onPolygonComplete?.(null, 0);
        return;
      }
    }
    onPolygonComplete?.(nextPoints, check.areaSqm);
  }

  function handleMapClick(e: MapMouseEvent) {
    if (mode === "select_only" && onToggleBlock) {
      const clickedFeature = e.features?.find((f) => f.layer?.id === "existing-blocks-fill");
      if (clickedFeature?.properties?.id && !clickedFeature?.properties?.sold) {
        onToggleBlock(String(clickedFeature.properties.id));
      }
      return;
    }

    if (mode !== "draw") return;

    if (enableBoxStamp && drawTool === "stamp") {
      const targetCenter = stampPreview?.center ?? [e.lngLat.lng, e.lngLat.lat];
      const boxPts =
        stampPreview?.points ??
        createBoxPolygonAt(targetCenter, stampDims.widthM, stampDims.lengthM, stampRotationDeg);
      const check = validateLotPolygon(boxPts);
      if (check.valid) {
        onStampBlock?.(boxPts, check.areaSqm);
      }
      return;
    }

    if (drawTool === "move_all") {
      if (justDraggedBlockRef.current) {
        justDraggedBlockRef.current = false;
        return;
      }
      const clickedFeature = e.features?.find((f) => f.layer?.id === "existing-blocks-fill");
      if (clickedFeature?.properties?.id) {
        const id = String(clickedFeature.properties.id);
        const isMulti =
          e.originalEvent.ctrlKey || e.originalEvent.metaKey || e.originalEvent.shiftKey;
        if (isMulti) {
          setMoveSelectedIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
          );
        } else {
          setMoveSelectedIds([id]);
        }
      } else {
        setMoveSelectedIds([]);
      }
      return;
    }

    if (!closed && points.length === 0 && onSelectExistingBlock) {
      const clickedFeature = e.features?.find((f) => f.layer?.id === "existing-blocks-fill");
      if (clickedFeature?.properties?.id) {
        onSelectExistingBlock(String(clickedFeature.properties.id));
        return;
      }
    }

    if (closed) return;
    const { lng, lat } = e.lngLat;
    pushPointsSnapshot();
    setPoints((prev) => [...prev, [lng, lat]]);
  }

  function handleMoveWholeActiveBlock(newCenterLng: number, newCenterLat: number, commit = false) {
    if (!activeBlockCentroid) return;
    const dLng = newCenterLng - activeBlockCentroid[0];
    const dLat = newCenterLat - activeBlockCentroid[1];
    setPoints((prev) => {
      const next = translatePoints(prev, dLng, dLat);
      if (commit && closed) {
        const check = validateLotPolygon(next);
        if (check.valid && check.polygon) {
          if (!allowedPolygons || !checkBoundaryExceed(check.polygon, allowedPolygons, reservedPolygons).exceeds) {
            onPolygonComplete?.(next, check.areaSqm);
          } else {
            onPolygonComplete?.(null, 0);
          }
        } else {
          onPolygonComplete?.(null, 0);
        }
      }
      return next;
    });
  }

  function pushPointsSnapshot() {
    setPointsHistory((prev) => [
      ...prev.slice(-19),
      { points: points.map((p) => [...p]), closed },
    ]);
    setPointsRedoStack([]);
  }

  function applyPointsSnapshot(snap: { points: Position[]; closed: boolean }) {
    setPoints(snap.points);
    if (snap.closed && snap.points.length >= 3) {
      finishPolygon(snap.points);
    } else {
      setClosed(false);
      onPolygonComplete?.(null, 0);
    }
  }

  function handleCloseAtFirstDot() {
    if (points.length < 3 || closed) return;
    pushPointsSnapshot();
    finishPolygon(points);
  }

  function handleUndo() {
    if (pointsHistory.length > 0) {
      const prevSnap = pointsHistory[pointsHistory.length - 1];
      setPointsRedoStack((prev) => [...prev.slice(-19), { points: points.map((p) => [...p]), closed }]);
      setPointsHistory((prev) => prev.slice(0, -1));
      applyPointsSnapshot(prevSnap);
      return;
    }
    if (points.length === 0) return;
    setPointsRedoStack((prev) => [...prev.slice(-19), { points: points.map((p) => [...p]), closed }]);
    if (closed) {
      setClosed(false);
      onPolygonComplete?.(null, 0);
      return;
    }
    setPoints((prev) => prev.slice(0, -1));
  }

  function handleRedoPoints() {
    if (pointsRedoStack.length === 0) return;
    const next = pointsRedoStack[pointsRedoStack.length - 1];
    setPointsHistory((prev) => [...prev.slice(-19), { points: points.map((p) => [...p]), closed }]);
    setPointsRedoStack((prev) => prev.slice(0, -1));
    applyPointsSnapshot(next);
  }

  function handleClear() {
    setPointsHistory([]);
    setPointsRedoStack([]);
    setPoints([]);
    setClosed(false);
    setGpsError(null);
    onPolygonComplete?.(null, 0);
  }

  function handleMarkGpsCorner() {
    if (mode !== "draw" || closed) return;
    setGpsError(null);
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      setGpsError("GPS location is unavailable in this browser.");
      return;
    }
    setMarkingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setMarkingGps(false);
        const lng = pos.coords.longitude;
        const lat = pos.coords.latitude;
        pushPointsSnapshot();
        setPoints((prev) => [...prev, [lng, lat]]);
        setGpsFlyTarget({ lat, lng, zoom: 18, seq: Date.now() });
      },
      () => {
        setMarkingGps(false);
        setGpsError("Could not read your GPS corner. Please allow location access.");
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }

  function handleMovePoint(idx: number, lng: number, lat: number, commit = false) {
    setPoints((prev) => {
      const next = prev.map((pt, i) => (i === idx ? [lng, lat] : pt));
      if (commit && closed) {
        const check = validateLotPolygon(next);
        if (!check.valid || !check.polygon) {
          onPolygonComplete?.(null, 0);
        } else if (allowedPolygons && checkBoundaryExceed(check.polygon, allowedPolygons, reservedPolygons).exceeds) {
          onPolygonComplete?.(null, 0);
        } else {
          onPolygonComplete?.(next, check.areaSqm);
        }
      }
      return next;
    });
  }

  function handleApplySegmentLength(segIdx: number) {
    const meters = Number(segMetersInput);
    if (!Number.isFinite(meters) || meters <= 0 || points.length < 2) {
      setEditingSegIdx(null);
      return;
    }
    const nextPoints = chooseSmartSegmentResize(
      points,
      segIdx,
      meters,
      existingBlocks.map((b) => b.geojson)
    );
    if (nextPoints) {
      pushPointsSnapshot();
      setPoints(nextPoints);
      if (closed) {
        const check = validateLotPolygon(nextPoints);
        if (!check.valid || !check.polygon) {
          onPolygonComplete?.(null, 0);
        } else if (allowedPolygons && checkBoundaryExceed(check.polygon, allowedPolygons, reservedPolygons).exceeds) {
          onPolygonComplete?.(null, 0);
        } else {
          onPolygonComplete?.(nextPoints, check.areaSqm);
        }
      }
    }
    setEditingSegIdx(null);
  }

  function handleClipToBoundary() {
    if (!exceedInfo?.clippedFeature) return;
    const geom = exceedInfo.clippedFeature.geometry;
    let ring: Position[] = [];
    if (geom.type === "Polygon") {
      ring = geom.coordinates[0].slice(0, -1);
    } else if (geom.type === "MultiPolygon") {
      ring = geom.coordinates[0][0].slice(0, -1);
    }
    if (ring.length >= 3) {
      pushPointsSnapshot();
      setPoints(ring);
      finishPolygon(ring);
    }
  }

  const floatingOverlay = (
    <>
      {/* Top-center floating FigJam status + metrics pill */}
      <div className="pointer-events-none absolute left-1/2 top-3 z-20 flex w-[calc(100%-4.25rem)] max-w-2xl -translate-x-1/2 flex-col items-center gap-2 pr-6 sm:w-[92%] sm:pr-0">
        {topOverlay ? <div className="pointer-events-auto">{topOverlay}</div> : null}

        <div
          aria-live="polite"
          className="pointer-events-auto flex flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-full border border-[#DCD6C8] bg-white/95 px-2.5 py-1 text-[11px] shadow-md backdrop-blur sm:gap-x-3 sm:px-4 sm:py-1.5 sm:text-xs"
        >
          {mode === "draw" ? (
            <span className="font-semibold text-[#184638]">
              {drawTool === "stamp"
                ? `Stamp ${stampDims.widthM.toFixed(1)}m × ${stampDims.lengthM.toFixed(1)}m (${stampRotationDeg}°)`
                : drawTool === "move_all"
                  ? "Select & drag blocks to move"
                  : !closed
                    ? points.length < 3
                      ? `Tap map (${points.length}/3 min)`
                      : "Tap first dot or Close Boundary"
                    : "Boundary closed"}
            </span>
          ) : (
            <span className="font-semibold text-[#184638]">
              Click any highlighted land block on the map to select it
            </span>
          )}

          {points.length >= 2 ? (
            <span className="tabular-nums text-[#4A5D56]">
              · Perimeter: <strong className="text-[#16221E]">{perimeterM.toFixed(1)} m</strong>
            </span>
          ) : null}

          {validation?.valid ? (
            <span className="tabular-nums text-[#184638]">
              · Area: <strong>{formatArea(validation.areaSqm, unit)}</strong>
            </span>
          ) : null}

          {mode === "draw" && drawTool === "move_all" && existingBlocks.length > 0 ? (
            <div className="flex items-center gap-1 border-l border-[#DCD6C8] pl-2">
              <button
                type="button"
                onClick={() => setMoveSelectedIds(existingBlocks.map((b) => b.id))}
                className="rounded-full bg-[#F1EDE4] px-2 py-0.5 text-[11px] font-semibold text-[#184638] hover:bg-[#E9BB70]/50"
              >
                Select All ({existingBlocks.length})
              </button>
              {moveSelectedIds.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setMoveSelectedIds([])}
                  className="rounded-full bg-[#F1EDE4] px-2 py-0.5 text-[11px] font-semibold text-[#4A5D56] hover:bg-red-50 hover:text-[#B42318]"
                >
                  Clear
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Validation / Boundary Exceed Floating Alert */}
        {validation && !validation.valid ? (
          <div
            role="alert"
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50/95 px-3.5 py-1.5 text-xs font-semibold text-[#B42318] shadow-md"
          >
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {validation.reason}
          </div>
        ) : null}

        {gpsError ? (
          <div
            role="alert"
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50/95 px-3.5 py-1.5 text-xs font-semibold text-[#B42318] shadow-md"
          >
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {gpsError}
          </div>
        ) : null}

        {exceedInfo?.exceeds ? (
          <div
            role="alert"
            className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-red-200 bg-white/95 px-4 py-2 text-xs shadow-lg"
          >
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#B42318]">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {exceedInfo.overlapsSold
                ? `Overlaps sold/reserved land by ${formatArea(exceedInfo.overflowSqm, unit)}`
                : `Exceeds landowner boundary by ${formatArea(exceedInfo.overflowSqm, unit)}`}
            </span>
            {exceedInfo.clippedFeature ? (
              <button
                type="button"
                onClick={handleClipToBoundary}
                className="inline-flex items-center gap-1 rounded-lg bg-[#184638] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#12352A]"
              >
                <Scissors className="h-3 w-3" aria-hidden="true" />
                Clip to available boundary
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Bottom-center FigJam-style Floating Dock */}
      <div className="absolute bottom-3 left-1/2 z-20 flex w-[calc(100%-1rem)] max-w-4xl -translate-x-1/2 flex-col items-center gap-2 sm:bottom-4 sm:w-auto sm:max-w-[95%]">
        {mode === "draw" && enableBoxStamp && drawTool === "stamp" ? (
          <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-[#DCD6C8] bg-white/95 px-3 py-2 text-xs shadow-xl backdrop-blur-md">
            <div className="flex items-center gap-0.5 rounded-lg bg-[#F1EDE4] p-0.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setStampSizeMode("area")}
                className={`rounded-md px-2 py-1 ${stampSizeMode === "area" ? "bg-[#184638] text-white" : "text-[#4A5D56]"}`}
              >
                Area (sqm)
              </button>
              <button
                type="button"
                onClick={() => setStampSizeMode("dimensions")}
                className={`rounded-md px-2 py-1 ${stampSizeMode === "dimensions" ? "bg-[#184638] text-white" : "text-[#4A5D56]"}`}
              >
                W × L (m)
              </button>
            </div>

            {stampSizeMode === "area" ? (
              <label className="flex items-center gap-1.5 font-semibold text-[#184638]">
                <span>Size</span>
                <input
                  type="number"
                  min="10"
                  step="10"
                  value={stampAreaInput}
                  onChange={(e) => setStampAreaInput(e.target.value)}
                  className="w-20 rounded-lg border border-[#DCD6C8] bg-white px-2 py-1 text-xs tabular-nums focus:outline-none"
                />
                <span className="text-[11px] font-normal text-[#4A5D56]">
                  sqm ({stampDims.widthM.toFixed(1)}m × {stampDims.lengthM.toFixed(1)}m)
                </span>
              </label>
            ) : (
              <div className="flex items-center gap-1 font-semibold text-[#184638]">
                <input
                  type="number"
                  min="2"
                  step="1"
                  value={stampWidthInput}
                  onChange={(e) => setStampWidthInput(e.target.value)}
                  aria-label="Stamp width in meters"
                  className="w-14 rounded-lg border border-[#DCD6C8] bg-white px-2 py-1 text-xs tabular-nums focus:outline-none"
                />
                <span className="text-[#4A5D56]">×</span>
                <input
                  type="number"
                  min="2"
                  step="1"
                  value={stampLengthInput}
                  onChange={(e) => setStampLengthInput(e.target.value)}
                  aria-label="Stamp length in meters"
                  className="w-14 rounded-lg border border-[#DCD6C8] bg-white px-2 py-1 text-xs tabular-nums focus:outline-none"
                />
                <span className="text-[11px] font-normal text-[#4A5D56]">
                  m ({Math.round(stampDims.areaSqm).toLocaleString("en-PH")} sqm)
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={() => setStampSnap((v) => !v)}
              title="Snap to nearby block edges and corners"
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                stampSnap
                  ? "border-[#184638] bg-[#184638] text-white"
                  : "border-[#DCD6C8] bg-white text-[#4A5D56]"
              }`}
            >
              <Magnet className="h-3 w-3" aria-hidden="true" />
              Snap
            </button>

            <button
              type="button"
              onClick={() => setStampRotationDeg(0)}
              title="Shift + Scroll or press Q / E to rotate. Click to reset to 0°."
              className="rounded-lg border border-[#DCD6C8] bg-[#FAF8F4] px-2 py-1 text-[11px] font-semibold text-[#184638] tabular-nums hover:bg-[#F1EDE4]"
            >
              {stampRotationDeg}°
            </button>

            {stampExtra}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-[#DCD6C8] bg-white/95 px-3 py-2 shadow-xl backdrop-blur-md">
        {mode === "draw" && enableBoxStamp ? (
          <div className="flex items-center gap-0.5 rounded-xl bg-[#F1EDE4] p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setDrawTool("polygon")}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 ${
                drawTool === "polygon" ? "bg-white text-[#184638] shadow-xs" : "text-[#4A5D56]"
              }`}
            >
              <PenTool className="h-3.5 w-3.5" aria-hidden="true" />
              Draw
            </button>
            <button
              type="button"
              onClick={() => setDrawTool("stamp")}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 ${
                drawTool === "stamp" ? "bg-white text-[#184638] shadow-xs" : "text-[#4A5D56]"
              }`}
            >
              <Square className="h-3.5 w-3.5" aria-hidden="true" />
              Square
            </button>
            {existingBlocks.length > 0 || (closed && points.length >= 3) ? (
              <button
                type="button"
                onClick={() => {
                  setDrawTool("move_all");
                  setMoveSelectedIds([]);
                }}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 ${
                  drawTool === "move_all" ? "bg-white text-[#184638] shadow-xs" : "text-[#4A5D56]"
                }`}
              >
                <Move className="h-3.5 w-3.5" aria-hidden="true" />
                Move
              </button>
            ) : null}
          </div>
        ) : null}
        {mode === "draw" ? (
          <>
            <button
              type="button"
              onClick={handleMarkGpsCorner}
              disabled={closed || markingGps}
              title="Stand at a corner of your land and tap to mark your exact GPS point"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#184638] bg-white px-3 py-1.5 text-xs font-semibold text-[#184638] hover:bg-[#F1EDE4] disabled:opacity-40"
            >
              {markingGps ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {markingGps ? "Getting GPS..." : "Mark GPS Corner"}
            </button>
            <button
              type="button"
              onClick={handleCloseAtFirstDot}
              disabled={points.length < 3 || closed}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#E9BB70] px-3 py-1.5 text-xs font-bold text-[#184638] hover:brightness-95 disabled:opacity-40"
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Close Boundary
            </button>
            <button
              type="button"
              onClick={() => {
                if ((points.length > 0 || pointsHistory.length > 0) && drawTool !== "move_all") {
                  handleUndo();
                } else if (canUndoBlocks) {
                  onUndoBlocks?.();
                }
              }}
              disabled={points.length === 0 && pointsHistory.length === 0 && !canUndoBlocks}
              title="Undo last action (Ctrl+Z)"
              className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-[#16221E] hover:bg-[#F1EDE4] disabled:opacity-40"
            >
              <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
              Undo
            </button>
            <button
              type="button"
              onClick={() => {
                if (pointsRedoStack.length > 0 && drawTool !== "move_all") {
                  handleRedoPoints();
                } else if (canRedoBlocks) {
                  onRedoBlocks?.();
                }
              }}
              disabled={pointsRedoStack.length === 0 && !canRedoBlocks}
              title="Redo (Ctrl+Y)"
              className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-[#16221E] hover:bg-[#F1EDE4] disabled:opacity-40"
            >
              <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
              Redo
            </button>
            <button
              type="button"
              onClick={handleClear}
              disabled={points.length === 0}
              className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-[#B42318] hover:bg-red-50 disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </button>
          </>
        ) : null}

        {onUnitChange ? (
          <div className="flex items-center gap-0.5 rounded-xl bg-[#F1EDE4] p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => onUnitChange("sqm")}
              className={`rounded-lg px-2.5 py-1 ${unit === "sqm" ? "bg-white text-[#184638] shadow-xs" : "text-[#4A5D56]"}`}
            >
              sqm
            </button>
            <button
              type="button"
              onClick={() => onUnitChange("ha")}
              className={`rounded-lg px-2.5 py-1 ${unit === "ha" ? "bg-white text-[#184638] shadow-xs" : "text-[#4A5D56]"}`}
            >
              ha
            </button>
          </div>
        ) : null}

        {dockExtra}
        </div>
      </div>
    </>
  );

  return (
    <MapCanvas
      heightClass={heightClass}
      edgeToEdge={edgeToEdge}
      autoLocate={autoLocate}
      flyToTarget={gpsFlyTarget ?? flyToTarget}
      fitBoundsTarget={fitBoundsTarget}
      onWheelCapture={(e) => {
        if (mode === "draw" && enableBoxStamp && drawTool === "stamp" && e.shiftKey) {
          e.preventDefault();
          e.stopPropagation();
          const step = e.deltaY > 0 ? 5 : -5;
          setStampRotationDeg((d) => (d + step + 360) % 360);
        }
      }}
      initialViewState={{
        latitude: initialCenter.lat,
        longitude: initialCenter.lng,
        zoom: initialCenter.zoom ?? 15,
      }}
      doubleClickZoom={mode !== "draw" || closed}
      interactiveLayerIds={
        mode === "select_only" ||
        (mode === "draw" && drawTool === "move_all") ||
        (mode === "draw" && drawTool === "polygon" && !closed && points.length === 0 && Boolean(onSelectExistingBlock))
          ? ["existing-blocks-fill"]
          : undefined
      }
      cursor={
        mode === "draw" && drawTool === "stamp"
          ? "crosshair"
          : mode === "draw" && drawTool === "move_all"
            ? dragBlockStart
              ? "grabbing"
              : hoveringSelectedBlock
                ? "move"
                : "pointer"
            : mode === "draw" && !closed
              ? "crosshair"
              : "pointer"
      }
      onClick={handleMapClick}
      onMouseDown={(e) => {
        if (mode !== "draw" || drawTool !== "move_all" || moveSelectedIds.length === 0) return;
        const hit = e.features?.find((f) => f.layer?.id === "existing-blocks-fill");
        const hitId = hit?.properties?.id ? String(hit.properties.id) : null;
        if (hitId && moveSelectedIds.includes(hitId)) {
          e.preventDefault();
          justDraggedBlockRef.current = false;
          setDragBlockStart([e.lngLat.lng, e.lngLat.lat]);
          setMoveAllDelta([0, 0]);
        }
      }}
      onMouseMove={(e) => {
        if (mode === "draw" && enableBoxStamp && drawTool === "stamp") {
          setHoverLngLat([e.lngLat.lng, e.lngLat.lat]);
          return;
        }
        if (mode === "draw" && drawTool === "move_all") {
          if (dragBlockStart) {
            const dLng = e.lngLat.lng - dragBlockStart[0];
            const dLat = e.lngLat.lat - dragBlockStart[1];
            if (Math.abs(dLng) > 1e-7 || Math.abs(dLat) > 1e-7) {
              justDraggedBlockRef.current = true;
            }
            setMoveAllDelta([dLng, dLat]);
            return;
          }
          const hit = e.features?.find((f) => f.layer?.id === "existing-blocks-fill");
          const hitId = hit?.properties?.id ? String(hit.properties.id) : null;
          setHoveringSelectedBlock(Boolean(hitId && moveSelectedIds.includes(hitId)));
        }
      }}
      onMouseLeave={() => {
        if (hoverLngLat) setHoverLngLat(null);
        setHoveringSelectedBlock(false);
      }}
      overlay={floatingOverlay}
      fallbackText="Allow interactive maps to view street & satellite imagery and draw land boundaries."
    >
      {existingBlocks.length > 0 ? (
        <Source id="existing-blocks" type="geojson" data={existingBlocksCollection}>
          <Layer
            id="existing-blocks-fill"
            type="fill"
            paint={{
              "fill-color": [
                "case",
                ["boolean", ["get", "sold"], false],
                "#94A3B8",
                ["boolean", ["get", "selected"], false],
                "#184638",
                "#E9BB70",
              ],
              "fill-opacity": [
                "case",
                ["boolean", ["get", "sold"], false],
                0.55,
                ["boolean", ["get", "selected"], false],
                0.45,
                0.32,
              ],
            }}
          />
          <Layer
            id="existing-blocks-line"
            type="line"
            paint={{
              "line-color": "#184638",
              "line-width": 2.5,
            }}
          />
          <Layer
            id="existing-blocks-label"
            type="symbol"
            layout={{
              "text-field": ["get", "label"],
              "text-size": 12,
            }}
            paint={{
              "text-color": "#184638",
              "text-halo-color": "#FFFFFF",
              "text-halo-width": 1.5,
            }}
          />
        </Source>
      ) : null}

      {soldPortions.length > 0 ? (
        <Source id="sold-portions" type="geojson" data={soldPortionsCollection}>
          <Layer
            id="sold-portions-fill"
            type="fill"
            paint={{
              "fill-color": "#94A3B8",
              "fill-opacity": 0.65,
            }}
          />
          <Layer
            id="sold-portions-line"
            type="line"
            paint={{
              "line-color": "#475569",
              "line-width": 2,
              "line-dasharray": [2, 2],
            }}
          />
          <Layer
            id="sold-portions-label"
            type="symbol"
            layout={{
              "text-field": ["get", "label"],
              "text-size": 11,
            }}
            paint={{
              "text-color": "#1E293B",
              "text-halo-color": "#FFFFFF",
              "text-halo-width": 1.5,
            }}
          />
        </Source>
      ) : null}

      {draftFillGeoJson ? (
        <Source id="draft-fill" type="geojson" data={draftFillGeoJson}>
          <Layer
            id="draft-fill-layer"
            type="fill"
            paint={{
              "fill-color": exceedInfo?.exceeds ? "#B42318" : "#184638",
              "fill-opacity": 0.28,
            }}
          />
        </Source>
      ) : null}

      {soldPortions.length > 0 ? (
        <Source id="sold-portions" type="geojson" data={soldPortionsCollection}>
          <Layer
            id="sold-portions-fill"
            type="fill"
            paint={{
              "fill-color": "#94A3B8",
              "fill-opacity": 0.65,
            }}
          />
          <Layer
            id="sold-portions-line"
            type="line"
            paint={{
              "line-color": "#475569",
              "line-width": 2,
              "line-dasharray": [2, 2],
            }}
          />
          <Layer
            id="sold-portions-label"
            type="symbol"
            layout={{
              "text-field": ["get", "label"],
              "text-size": 11,
            }}
            paint={{
              "text-color": "#1E293B",
              "text-halo-color": "#FFFFFF",
              "text-halo-width": 1.5,
            }}
          />
        </Source>
      ) : null}

      {exceedInfo?.exceeds && exceedInfo.overflowFeature ? (
        <Source id="exceed-overflow" type="geojson" data={exceedInfo.overflowFeature as Feature<Polygon | MultiPolygon>}>
          <Layer
            id="exceed-overflow-fill"
            type="fill"
            paint={{
              "fill-color": "#B42318",
              "fill-opacity": 0.55,
            }}
          />
        </Source>
      ) : null}

      {soldPortions.length > 0 ? (
        <Source id="sold-portions" type="geojson" data={soldPortionsCollection}>
          <Layer
            id="sold-portions-fill"
            type="fill"
            paint={{
              "fill-color": "#94A3B8",
              "fill-opacity": 0.65,
            }}
          />
          <Layer
            id="sold-portions-line"
            type="line"
            paint={{
              "line-color": "#475569",
              "line-width": 2,
              "line-dasharray": [2, 2],
            }}
          />
          <Layer
            id="sold-portions-label"
            type="symbol"
            layout={{
              "text-field": ["get", "label"],
              "text-size": 11,
            }}
            paint={{
              "text-color": "#1E293B",
              "text-halo-color": "#FFFFFF",
              "text-halo-width": 1.5,
            }}
          />
        </Source>
      ) : null}

      {draftLineGeoJson ? (
        <Source id="draft-line" type="geojson" data={draftLineGeoJson}>
          <Layer
            id="draft-line-layer"
            type="line"
            paint={{
              "line-color": exceedInfo?.exceeds ? "#B42318" : "#184638",
              "line-width": 3,
            }}
          />
        </Source>
      ) : null}

      {soldPortions.length > 0 ? (
        <Source id="sold-portions" type="geojson" data={soldPortionsCollection}>
          <Layer
            id="sold-portions-fill"
            type="fill"
            paint={{
              "fill-color": "#94A3B8",
              "fill-opacity": 0.65,
            }}
          />
          <Layer
            id="sold-portions-line"
            type="line"
            paint={{
              "line-color": "#475569",
              "line-width": 2,
              "line-dasharray": [2, 2],
            }}
          />
          <Layer
            id="sold-portions-label"
            type="symbol"
            layout={{
              "text-field": ["get", "label"],
              "text-size": 11,
            }}
            paint={{
              "text-color": "#1E293B",
              "text-halo-color": "#FFFFFF",
              "text-halo-width": 1.5,
            }}
          />
        </Source>
      ) : null}

      {segments.map((seg) => (
        <Marker key={`seg-${seg.index}`} longitude={seg.midpoint[0]} latitude={seg.midpoint[1]} anchor="center">
          {mode === "draw" && editingSegIdx === seg.index ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleApplySegmentLength(seg.index);
              }}
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
              className="flex items-center gap-1 rounded-full border border-[#184638] bg-white px-2.5 py-0.5 shadow-md focus-within:ring-2 focus-within:ring-[#184638] focus-within:ring-offset-1"
            >
              <input
                type="text"
                inputMode="decimal"
                autoFocus
                value={segMetersInput}
                onChange={(e) => {
                  const cleaned = e.target.value.replace(/[^0-9.]/g, "");
                  setSegMetersInput(cleaned);
                }}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === "Escape") setEditingSegIdx(null);
                }}
                aria-label="Edge length in meters"
                className="no-focus-ring w-14 border-0 bg-transparent p-0 text-center text-[11px] font-bold text-[#184638] tabular-nums"
              />
              <span className="text-[10px] font-medium text-[#4A5D56]">m</span>
              <button
                type="submit"
                onMouseDown={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                className="rounded-full bg-[#184638] px-2 py-0.5 text-[10px] font-bold text-white hover:bg-[#12352A]"
              >
                OK
              </button>
            </form>
          ) : mode === "draw" ? (
            <button
              type="button"
              onMouseDown={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                setEditingSegIdx(seg.index);
                setSegMetersInput(seg.meters.toFixed(1));
              }}
              title="Click to edit distance in meters"
              className="rounded-full border border-[#184638] bg-white/95 px-2 py-0.5 text-[11px] font-bold text-[#184638] shadow-xs tabular-nums hover:bg-[#E9BB70]"
            >
              {seg.label}
            </button>
          ) : (
            <div className="pointer-events-none rounded-full border border-[#184638] bg-white/95 px-2 py-0.5 text-[11px] font-bold text-[#184638] shadow-xs tabular-nums">
              {seg.label}
            </div>
          )}
        </Marker>
      ))}

      {stampPreview ? (
        <>
          <Source id="stamp-preview" type="geojson" data={stampPreview.geojson}>
            <Layer
              id="stamp-preview-fill"
              type="fill"
              paint={{
                "fill-color": "#184638",
                "fill-opacity": 0.22,
              }}
            />
            <Layer
              id="stamp-preview-line"
              type="line"
              paint={{
                "line-color": "#184638",
                "line-width": 2.5,
                "line-dasharray": [2, 2],
              }}
            />
          </Source>
          <Marker longitude={stampPreview.center[0]} latitude={stampPreview.center[1]} anchor="bottom">
            <div className="pointer-events-none mb-2 rounded-full border border-[#184638] bg-white/95 px-2.5 py-1 text-[11px] font-bold text-[#184638] shadow-md tabular-nums">
              {stampDims.widthM.toFixed(1)}m × {stampDims.lengthM.toFixed(1)}m · {Math.round(stampDims.areaSqm).toLocaleString("en-PH")} sqm
              {stampRotationDeg !== 0 ? ` · ${stampRotationDeg}°` : ""}
              {stampPreview.snapped ? " · Snapped" : ""}
            </div>
          </Marker>
        </>
      ) : null}

      {mode === "draw" && activeBlockCentroid && drawTool !== "move_all" ? (
        <Marker
          longitude={activeBlockCentroid[0]}
          latitude={activeBlockCentroid[1]}
          anchor="center"
          draggable
          onDragStart={() => pushPointsSnapshot()}
          onDrag={(ev) => handleMoveWholeActiveBlock(ev.lngLat.lng, ev.lngLat.lat, false)}
          onDragEnd={(ev) => handleMoveWholeActiveBlock(ev.lngLat.lng, ev.lngLat.lat, true)}
        >
          <div
            title="Drag to move this whole block"
            className="flex cursor-grab items-center gap-1 rounded-full border-2 border-[#184638] bg-[#E9BB70] px-2.5 py-1 text-[11px] font-bold text-[#184638] shadow-md active:cursor-grabbing"
          >
            <Move className="h-3 w-3" aria-hidden="true" />
            Move
          </div>
        </Marker>
      ) : null}

      {mode === "draw" && drawTool === "move_all" && allBlocksCentroid ? (
        <Marker
          longitude={allBlocksCentroid[0] + moveAllDelta[0]}
          latitude={allBlocksCentroid[1] + moveAllDelta[1]}
          anchor="center"
          draggable
          onDrag={(ev) => {
            setMoveAllDelta([
              ev.lngLat.lng - allBlocksCentroid[0],
              ev.lngLat.lat - allBlocksCentroid[1],
            ]);
          }}
          onDragEnd={(ev) => {
            const dLng = ev.lngLat.lng - allBlocksCentroid[0];
            const dLat = ev.lngLat.lat - allBlocksCentroid[1];
            setMoveAllDelta([0, 0]);
            if (closed && points.length >= 3) {
              setPoints((prev) => {
                const next = translatePoints(prev, dLng, dLat);
                const check = validateLotPolygon(next);
                if (check.valid) onPolygonComplete?.(next, check.areaSqm);
                return next;
              });
            }
            onMoveAllBlocks?.(dLng, dLat, moveSelectedIds);
          }}
        >
          <div
            title="Drag to move selected blocks together"
            className="flex cursor-grab items-center gap-1.5 rounded-full border-2 border-white bg-[#184638] px-3 py-1.5 text-xs font-bold text-white shadow-lg active:cursor-grabbing"
          >
            <Move className="h-3.5 w-3.5" aria-hidden="true" />
            {moveSelectedIds.length === existingBlocks.length
              ? `Move All (${existingBlocks.length})`
              : `Move Selected (${moveSelectedIds.length})`}
          </div>
        </Marker>
      ) : null}

      {points.map((pt, idx) => {
        const isFirstClosable = idx === 0 && points.length >= 3 && !closed;
        return (
          <Marker
            key={`pt-${idx}`}
            longitude={pt[0]}
            latitude={pt[1]}
            anchor="center"
            draggable={mode === "draw"}
            onDragStart={() => pushPointsSnapshot()}
            onDrag={(ev) => handleMovePoint(idx, ev.lngLat.lng, ev.lngLat.lat, false)}
            onDragEnd={(ev) => handleMovePoint(idx, ev.lngLat.lng, ev.lngLat.lat, true)}
          >
            {isFirstClosable ? (
              <button
                type="button"
                onClick={(ev) => {
                  ev.stopPropagation();
                  handleCloseAtFirstDot();
                }}
                title="Click to close lot boundary, or drag to move"
                aria-label="Click first point to close lot boundary, or drag to move"
                className="h-8 w-8 cursor-grab active:cursor-grabbing rounded-full border-2 border-[#184638] bg-[#E9BB70] shadow-md ring-4 ring-[#E9BB70]/50 transition-transform hover:scale-110"
              />
            ) : (
              <div
                title="Drag to move corner point"
                className={`h-4 w-4 cursor-grab active:cursor-grabbing rounded-full border-2 border-white shadow ${
                  idx === 0 ? "bg-[#E9BB70]" : "bg-[#184638]"
                }`}
              />
            )}
          </Marker>
        );
      })}
    </MapCanvas>
  );
}
