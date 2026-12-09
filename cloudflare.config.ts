import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "plotph",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-09",
    workersDev: true,
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      DATABASE_URL: bindings.secret(),
      NEON_AUTH_BASE_URL: bindings.secret(),
      NEON_AUTH_COOKIE_SECRET: bindings.secret(),
      NEON_REALTIME_URL: bindings.secret(),
      NEON_REALTIME_SECRET: bindings.secret(),
      AWS_REGION: bindings.secret(),
      AWS_ENDPOINT_URL_S3: bindings.secret(),
      AWS_ACCESS_KEY_ID: bindings.secret(),
      AWS_SECRET_ACCESS_KEY: bindings.secret(),
    },
  }),
});
