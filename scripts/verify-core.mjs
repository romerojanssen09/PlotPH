import * as turf from "@turf/turf";
import sharp from "sharp";
import { checkBoundaryExceed, measureSegments, validateLotPolygon } from "../src/lib/geometry.ts";

async function main() {
  // 1. Test live segment meters & polygon validation
  const landownerRing = [
    [120.980, 14.590],
    [120.982, 14.590],
    [120.982, 14.592],
    [120.980, 14.592],
  ];
  const segs = measureSegments(landownerRing, true);
  const val = validateLotPolygon(landownerRing);
  if (!val.valid || segs.length !== 4) {
    throw new Error("Landowner polygon validation failed");
  }
  console.log(`Polygon valid: ${Math.round(val.areaSqm)} sqm, first edge: ${segs[0].label}`);

  // 2. Test buyer exceed detection & 1-click clip
  const buyerExceedRing = [
    [120.981, 14.591],
    [120.983, 14.591], // extends outside 120.982!
    [120.983, 14.592],
    [120.981, 14.592],
  ];
  const buyerVal = validateLotPolygon(buyerExceedRing);
  const exceed = checkBoundaryExceed(buyerVal.polygon, [val.polygon]);
  if (!exceed.exceeds || !exceed.clippedFeature) {
    throw new Error("Boundary exceed detection failed");
  }
  console.log(
    `Exceed detected: ${Math.round(exceed.overflowSqm)} sqm outside; clipped area: ${Math.round(
      turf.area(exceed.clippedFeature)
    )} sqm`
  );

  // 3. Test Sharp WebP conversion
  const pngBuf = await sharp({
    create: { width: 64, height: 64, channels: 3, background: { r: 24, g: 70, b: 56 } },
  })
    .png()
    .toBuffer();
  const webpBuf = await sharp(pngBuf).webp({ quality: 82 }).toBuffer();
  const meta = await sharp(webpBuf).metadata();
  if (meta.format !== "webp") throw new Error("WebP conversion failed");
  console.log(`WebP conversion verified: ${pngBuf.byteLength}B PNG -> ${webpBuf.byteLength}B WebP`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
