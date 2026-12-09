import { fileURLToPath } from "node:url";
import sharp from "sharp";

const source = fileURLToPath(new URL("../public/parcel-aerial.webp", import.meta.url));
const output = fileURLToPath(new URL("../public/og-image.jpg", import.meta.url));
const logo = fileURLToPath(new URL("../public/plotph-mark.svg", import.meta.url));
const icon = fileURLToPath(new URL("../public/icon.png", import.meta.url));
const width = 1200;
const sourceHeight = 900;
const height = 630;
const top = 175;

const pixels = (points) => points
  .map(([x, y]) => `${Math.round(x * width / 100)},${Math.round(y * sourceHeight / 100 - top)}`)
  .join(" ");
const blockA = pixels([[18, 28], [49, 23], [49, 65], [16, 60]]);
const blockB = pixels([[49, 23], [83, 26], [79, 70], [49, 65]]);

const overlay = `
<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#162e24" stop-opacity="0"/>
      <stop offset="1" stop-color="#162e24" stop-opacity="0.92"/>
    </linearGradient>
  </defs>
  <polygon points="${blockA}" fill="#8c713b" fill-opacity="0.78" stroke="#f8e6af" stroke-width="5" stroke-linejoin="round"/>
  <polygon points="${blockB}" fill="#45654a" fill-opacity="0.72" stroke="#f8e6af" stroke-width="5" stroke-linejoin="round"/>
  <g font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="22" fill="#fff" text-anchor="middle">
    <rect x="344" y="184" width="104" height="38" rx="7" fill="#162e24" stroke="#f8e6af"/>
    <text x="396" y="210">Block A</text>
    <rect x="740" y="220" width="104" height="38" rx="7" fill="#162e24" stroke="#f8e6af"/>
    <text x="792" y="246">Block B</text>
  </g>
  <rect y="330" width="1200" height="300" fill="url(#fade)"/>
  <g font-family="Georgia, 'Times New Roman', serif" fill="#fff">
    <text x="64" y="548" font-size="64" font-weight="700">Find land. See the boundaries.</text>
    <text x="64" y="596" font-size="28" fill="#f8e6af">PlotPH · Land marketplace for the Philippines</text>
  </g>
</svg>`;

await Promise.all([
  sharp(source)
    .resize(width, sourceHeight)
    .extract({ left: 0, top, width, height })
    .composite([{ input: Buffer.from(overlay) }])
    .jpeg({ quality: 86, mozjpeg: true })
    .toFile(output),
  sharp(logo, { density: 288 }).resize(192, 192).png().toFile(icon),
]);

console.log("Wrote public/og-image.jpg and public/icon.png");
