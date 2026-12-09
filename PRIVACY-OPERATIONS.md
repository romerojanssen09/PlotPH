# PlotPH Third-Party SDK & Privacy Operations Audit

## Third-Party SDK Inventory
| Service / SDK | Purpose | Consent Gating | Data Sent |
| :--- | :--- | :--- | :--- |
| Neon (Lakebase Postgres, Auth, Realtime, Object Storage) | Core application database, password-hashed authentication, live inquiry chat, and WebP photo storage | Strictly Necessary (Session & Service) | Account email/display name, land boundaries, sanitized WebP photos, inquiry messages |
| Mapbox GL (`react-map-gl`) + Google Maps Raster Tiles | Interactive map rendering and street/satellite imagery | **Opt-in Required** (`cookieChoice === "maps"`) | Tile viewport coordinates (`x, y, z`) only after user consents |
| `@turf/turf` | Client/server boundary area, segment meter distance, and exceed/clip math | Local computation only | None (runs 100% locally) |
| `sharp` | Server-side image compression to `.webp` and **EXIF/GPS metadata removal** | Local server processing | Strips camera GPS/device metadata before storage |

## Compliance & Dark Pattern Audit
- **Zero Ad/Analytics Trackers**: No Google Analytics, Meta Pixel, or third-party ad SDKs are installed.
- **No Pre-Checked Consent Boxes**: Sign-up, listing submission, and inquiry forms require explicit unchecked opt-in.
- **No Device Location Storage**: Browser geolocation (`navigator.geolocation`) is used strictly client-side to `flyTo` / center the map view (`setView`) with Bacolod City (`10.6765, 122.9509`) as the fallback; coordinates are never saved or logged.
- **Data Deletion**: Users can request data deletion at `/account/privacy` (confirmed by an administrator with user notification).
- **Philippine Laws**: Links and disclosures provided for RA 10173 (Data Privacy Act), RA 8792 (E-Commerce Act), RA 7394 (Consumer Act), and RA 9646 (RESA).
