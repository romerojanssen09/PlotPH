import "./globals.css";
import { getSessionContext } from "@/controllers/session.controller";
import { getUnreadInquiryCount } from "@/models/inquiry.model";
import { AppShell } from "@/views/layout/AppShell";

export { metadata, viewport } from "./metadata";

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
