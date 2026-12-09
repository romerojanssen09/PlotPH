import type { Metadata, Viewport } from "next";

export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://plotph.likedjans.workers.dev").replace(/\/+$/, "");

const title = "PlotPH | Land for sale in the Philippines";
const description =
  "Find land for sale in the Philippines on an interactive map. See each block's boundaries, size and price, then message the landowner directly.";
const socialImage = {
  url: "/og-image.jpg?v=1",
  width: 1200,
  height: 630,
  type: "image/jpeg",
  alt: "Aerial view of farmland with two blocks marked on a PlotPH map",
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: title, template: "%s | PlotPH" },
  description,
  applicationName: "PlotPH",
  icons: { icon: "/plotph-mark.svg", apple: "/icon.png" },
  openGraph: {
    type: "website",
    siteName: "PlotPH",
    locale: "en_PH",
    url: "/",
    title,
    description,
    images: [socialImage],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: [{ url: socialImage.url, alt: socialImage.alt }],
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#184638",
};
