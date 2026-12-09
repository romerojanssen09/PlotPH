# PlotPH

## Deploy to Cloudflare Workers

The Worker is named `plotph` in `cloudflare.config.ts`. It uses vinext to run the Next.js pages and API routes on Workers.

1. Install dependencies with Node.js 24 and sign in to the Cloudflare account that will host the site.

   ```sh
   npm ci
   npx cf auth login
   ```

2. Set `NEXT_PUBLIC_SITE_URL` to the final HTTPS origin in `.env.production.local`. For a `workers.dev` deployment, use `https://plotph.<your-workers-subdomain>.workers.dev`. Set `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN` for the map and `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` if you use Google geocoding. The build can also read the map keys from `.env.local`.

3. Create a local `.env.cloudflare` file using the production Neon branch settings. Include the runtime variables below. Git ignores this file.

   - Database and Auth — `DATABASE_URL`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET`
   - Realtime — `NEON_REALTIME_URL`, `NEON_REALTIME_SECRET`
   - Object Storage — `AWS_REGION`, `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`

4. Build and upload the Worker and its runtime secrets together.

   ```sh
   npm run build:vinext
   npx cf deploy --prebuilt --secrets-file .env.cloudflare
   ```

5. Open the deployed URL and check Explore, listing photos, and sign-in. Add the site's HTTPS origin to the Neon Auth trusted domains if Neon Auth rejects the origin.

To test the production build locally with `.env.local`, run `npm run start:vinext` after building.
