import type { Metadata } from "next";
import "./globals.css";
import { getSessionContext } from "@/controllers/session.controller";
import { getUnreadInquiryCount } from "@/models/inquiry.model";
import { AppShell } from "@/views/layout/AppShell";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "PlotPH — Draw, Verify & Negotiate Land Parcels in the Philippines",
    template: "%s | PlotPH",
  },
  description:
    "Draw multiple land blocks on an interactive map, verify listings with real property photos, and negotiate directly with landowners in real time.",
  keywords: [
    "PlotPH",
    "Philippine land marketplace",
    "buy land Philippines",
    "sell land blocks",
    "land boundary map",
    "direct landowner negotiation",
  ],
  authors: [{ name: "PlotPH" }],
  icons: {
    icon: "/plotph-mark.svg",
    apple: "/plotph-mark.svg",
  },
  openGraph: {
    type: "website",
    locale: "en_PH",
    url: siteUrl,
    siteName: "PlotPH",
    title: "PlotPH — Draw, Verify & Negotiate Land Parcels in the Philippines",
    description:
      "Interactive map-based land marketplace where landowners draw blocks for sale and buyers select or draw the exact land they want.",
    images: [
      {
        url: "/plotph-mark.svg",
        width: 512,
        height: 512,
        alt: "PlotPH land parcel brand mark",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "PlotPH — Interactive Land Marketplace",
    description:
      "Draw land blocks for sale, measure boundaries in meters, and negotiate directly with landowners.",
    images: ["/plotph-mark.svg"],
  },
  alternates: {
    canonical: siteUrl,
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let session = null;
  let unreadMessages = 0;
  try {
    session = await getSessionContext();
    if (session) {
      unreadMessages = await getUnreadInquiryCount(session.userId);
    }
  } catch {
    session = null;
  }

  return (
    <html lang="en">
      <body>
        <AppShell initialUser={session} initialUnreadMessages={unreadMessages}>
          {children}
        </AppShell>
      </body>
    </html>
  );
}
