import * as turf from "@turf/turf";
import type { Feature, LineString, Polygon, MultiPolygon, Position } from "geojson";

export interface SegmentMeasurement {
  index: number;
  midpoint: [number, number];
  meters: number;
  label: string;
}

export function closeRing(points: Position[]): Position[] {
  if (points.length === 0) return [];
  const first = points[0];
  const last = points[points.length - 1];
  if (first[0] === last[0] && first[1] === last[1]) return points;
  return [...points, first];
}

export function measureSegments(points: Position[], closed = false): SegmentMeasurement[] {
  if (points.length < 2) return [];
  const seq = closed && points.length >= 3 ? closeRing(points) : points;
  const segments: SegmentMeasurement[] = [];
  for (let i = 0; i < seq.length - 1; i++) {
    const a = seq[i];
    const b = seq[i + 1];
    const meters = turf.distance(turf.point(a), turf.point(b), { units: "meters" });
    const midpoint: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    segments.push({
      index: i,
      midpoint,
      meters,
      label: meters >= 1000 ? `${(meters / 1000).toFixed(2)} km` : `${meters.toFixed(1)} m`,
    });
  }
  return segments;
}

export function totalPerimeterMeters(points: Position[], closed = false): number {
  return measureSegments(points, closed).reduce((sum, s) => sum + s.meters, 0);
}

export function resizeSegmentEndpoint(a: Position, b: Position, newMeters: number): Position {
  if (!Number.isFinite(newMeters) || newMeters <= 0) return b;
  const from = turf.point(a);
  const to = turf.point(b);
  const bearing = turf.bearing(from, to);
  const dest = turf.destination(from, newMeters, bearing, { units: "meters" });
  return dest.geometry.coordinates;
}

function isPointAnchoredToExisting(pt: Position, existingFeatures: Feature<Polygon>[]): boolean {
  const p = turf.point(pt);
  for (const feat of existingFeatures) {
    try {
      if (turf.booleanPointInPolygon(p, feat)) return true;
      const line = turf.polygonToLine(feat);
      if (line.type === "Feature" && line.geometry.type === "LineString") {
        if (turf.pointToLineDistance(p, line as Feature<LineString>, { units: "meters" }) < 1.5) {
          return true;
        }
      }
    } catch {
      // ignore malformed geometry
    }
  }
  return false;
}

function computeOverlapArea(candidatePoints: Position[], existingFeatures: Feature<Polygon>[]): number {
  if (candidatePoints.length < 3 || existingFeatures.length === 0) return 0;
  try {
    const poly = turf.polygon([closeRing(candidatePoints)]);
    let total = 0;
    for (const feat of existingFeatures) {
      const hit = turf.intersect(turf.featureCollection([poly, feat]));
      if (hit) {
        total += turf.area(hit);
      }
    }
    return total;
  } catch {
    return Infinity;
  }
}

function buildMovedPoints(
  points: Position[],
  moveIdx: number,
  _fixedIdx: number,
  newPos: Position
): Position[] {
  return points.map((pt, i) => (i === moveIdx ? newPos : pt));
}

export function chooseSmartSegmentResize(
  points: Position[],
  segIdx: number,
  newMeters: number,
  existingFeatures: Feature<Polygon>[]
): Position[] | null {
  if (points.length < 2 || !Number.isFinite(newMeters) || newMeters <= 0) return null;
  const aIdx = segIdx;
  const bIdx = (segIdx + 1) % points.length;
  const a = points[aIdx];
  const b = points[bIdx];

  const moveBPos = resizeSegmentEndpoint(a, b, newMeters);
  const candB = buildMovedPoints(points, bIdx, aIdx, moveBPos);
  if (existingFeatures.length === 0 || points.length < 3) {
    return candB;
  }

  const moveAPos = resizeSegmentEndpoint(b, a, newMeters);
  const candA = buildMovedPoints(points, aIdx, bIdx, moveAPos);

  const overlapB = computeOverlapArea(candB, existingFeatures);
  const overlapA = computeOverlapArea(candA, existingFeatures);

  // Prefer the direction that avoids overlapping already-filled blocks
  if (overlapA + 0.5 < overlapB) {
    return candA;
  }
  if (overlapB + 0.5 < overlapA) {
    return candB;
  }

  // If neither overlaps significantly, keep any corner anchored to an existing block fixed
  const bAnchored = isPointAnchoredToExisting(b, existingFeatures);
  const aAnchored = isPointAnchoredToExisting(a, existingFeatures);
  if (bAnchored && !aAnchored) {
    return candA;
  }

  return candB;
}

export function validateLotPolygon(points: Position[]): {
  valid: boolean;
  reason?: string;
  polygon?: Feature<Polygon>;
  areaSqm: number;
} {
  if (points.length < 3) {
    return { valid: false, reason: "Place at least 3 points and click the first point to close the boundary.", areaSqm: 0 };
  }
  const ring = closeRing(points);
  const polygon = turf.polygon([ring]);
  const kinks = turf.kinks(polygon);
  if (kinks.features.length > 0) {
    return { valid: false, reason: "Boundary lines cannot cross each other. Please adjust the points.", areaSqm: 0 };
  }
  const areaSqm = turf.area(polygon);
  if (areaSqm < 10) {
    return { valid: false, reason: "Drawn area is too small (minimum 10 sqm).", areaSqm };
  }
  return { valid: true, polygon, areaSqm };
}

export function unionPolygons(polygons: Feature<Polygon>[]): Feature<Polygon | MultiPolygon> | null {
  if (polygons.length === 0) return null;
  if (polygons.length === 1) return polygons[0];
  return turf.union(turf.featureCollection(polygons)) as Feature<Polygon | MultiPolygon> | null;
}

export function checkBoundaryExceed(
  buyerPolygon: Feature<Polygon>,
  landownerPolygons: Feature<Polygon>[],
  reservedPolygons: Feature<Polygon>[] = []
): {
  exceeds: boolean;
  overlapsSold: boolean;
  overflowSqm: number;
  selectedAreaSqm: number;
  overflowFeature: Feature<Polygon | MultiPolygon> | null;
  clippedFeature: Feature<Polygon | MultiPolygon> | null;
} {
  const selectedAreaSqm = turf.area(buyerPolygon);
  const allowedUnion = unionPolygons(landownerPolygons);
  if (!allowedUnion) {
    return {
      exceeds: true,
      overlapsSold: false,
      overflowSqm: selectedAreaSqm,
      selectedAreaSqm,
      overflowFeature: buyerPolygon,
      clippedFeature: null,
    };
  }

  let effectiveAllowed: Feature<Polygon | MultiPolygon> | null = allowedUnion;
  let overlapsSold = false;
  if (reservedPolygons.length > 0) {
    const reservedUnion = unionPolygons(reservedPolygons);
    if (reservedUnion) {
      try {
        const soldHit = turf.intersect(turf.featureCollection([buyerPolygon, reservedUnion]));
        if (soldHit && turf.area(soldHit) > 0.5) {
          overlapsSold = true;
        }
        effectiveAllowed = turf.difference(
          turf.featureCollection([allowedUnion, reservedUnion])
        ) as Feature<Polygon | MultiPolygon> | null;
      } catch {
        // ignore degenerate difference
      }
    }
  }

  if (!effectiveAllowed) {
    return {
      exceeds: true,
      overlapsSold: true,
      overflowSqm: selectedAreaSqm,
      selectedAreaSqm,
      overflowFeature: buyerPolygon,
      clippedFeature: null,
    };
  }

  const diff = turf.difference(turf.featureCollection([buyerPolygon, effectiveAllowed]));
  const overflowSqm = diff ? turf.area(diff) : 0;
  // Tolerance of 0.5 sqm for floating-point edge rounding
  const exceeds = overflowSqm > 0.5;
  const clipped = turf.intersect(turf.featureCollection([buyerPolygon, effectiveAllowed]));

  return {
    exceeds,
    overlapsSold: exceeds && overlapsSold,
    overflowSqm: exceeds ? overflowSqm : 0,
    selectedAreaSqm,
    overflowFeature: exceeds ? (diff as Feature<Polygon | MultiPolygon>) : null,
    clippedFeature: clipped as Feature<Polygon | MultiPolygon> | null,
  };
}

export function formatArea(sqm: number, unit: "sqm" | "ha" = "sqm"): string {
  if (unit === "ha") {
    return `${(sqm / 10000).toFixed(4)} ha`;
  }
  return `${Math.round(sqm).toLocaleString("en-PH")} sqm`;
}

export function createBoxPolygonAt(
  center: Position,
  widthMeters: number,
  lengthMeters: number,
  rotationDeg = 0
): Position[] {
  const halfWKm = Math.max(widthMeters, 1) / 2000;
  const halfLKm = Math.max(lengthMeters, 1) / 2000;
  const centerPt = turf.point(center);
  const east = turf.destination(centerPt, halfWKm, 90, { units: "kilometers" }).geometry.coordinates[0];
  const west = turf.destination(centerPt, halfWKm, -90, { units: "kilometers" }).geometry.coordinates[0];
  const north = turf.destination(centerPt, halfLKm, 0, { units: "kilometers" }).geometry.coordinates[1];
  const south = turf.destination(centerPt, halfLKm, 180, { units: "kilometers" }).geometry.coordinates[1];
  const rect: Position[] = [
    [west, north],
    [east, north],
    [east, south],
    [west, south],
  ];
  if (!rotationDeg) return rect;
  const poly = turf.polygon([closeRing(rect)]);
  const rotated = turf.transformRotate(poly, rotationDeg, { pivot: centerPt });
  return rotated.geometry.coordinates[0].slice(0, -1);
}

export function getPolygonBounds(
  points: Position[]
): [[number, number], [number, number]] | null {
  if (points.length === 0) return null;
  let minLng = Infinity;
  let minLat = Infinity;
  let maxLng = -Infinity;
  let maxLat = -Infinity;
  for (const [lng, lat] of points) {
    if (lng < minLng) minLng = lng;
    if (lat < minLat) minLat = lat;
    if (lng > maxLng) maxLng = lng;
    if (lat > maxLat) maxLat = lat;
  }
  return [
    [minLng, minLat],
    [maxLng, maxLat],
  ];
}

export function translatePoints(points: Position[], deltaLng: number, deltaLat: number): Position[] {
  return points.map(([lng, lat]) => [lng + deltaLng, lat + deltaLat]);
}

export function getPolygonCentroid(points: Position[]): Position {
  if (points.length === 0) return [122.9509, 10.6765];
  let sumLng = 0;
  let sumLat = 0;
  for (const [lng, lat] of points) {
    sumLng += lng;
    sumLat += lat;
  }
  return [sumLng / points.length, sumLat / points.length];
}

export function snapBoxCenterToExisting(
  center: Position,
  widthMeters: number,
  lengthMeters: number,
  existingPolygons: Position[][],
  rotationDeg = 0,
  thresholdMeters = 4
): { center: Position; snapped: boolean } {
  if (existingPolygons.length === 0) return { center, snapped: false };
  const boxCorners = createBoxPolygonAt(center, widthMeters, lengthMeters, rotationDeg);
  const metersPerDegLat = 111320;
  const metersPerDegLng = Math.max(111320 * Math.cos((center[1] * Math.PI) / 180), 1);

  let bestDistM = thresholdMeters;
  let bestDeltaLng = 0;
  let bestDeltaLat = 0;
  let snapped = false;

  for (const poly of existingPolygons) {
    for (const [vx, vy] of poly) {
      for (const [cx, cy] of boxCorners) {
        const dLng = vx - cx;
        const dLat = vy - cy;
        const distM = Math.hypot(dLng * metersPerDegLng, dLat * metersPerDegLat);
        if (distM < bestDistM) {
          bestDistM = distM;
          bestDeltaLng = dLng;
          bestDeltaLat = dLat;
          snapped = true;
        }
      }
    }
  }

  if (!snapped) return { center, snapped: false };
  return {
    center: [center[0] + bestDeltaLng, center[1] + bestDeltaLat],
    snapped: true,
  };
}

export function formatPhp(amount: number): string {
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    maximumFractionDigits: 0,
  }).format(amount);
}
