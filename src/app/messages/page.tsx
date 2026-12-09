import { redirect } from "next/navigation";
import { getSessionContext } from "@/controllers/session.controller";
import { handleListMyInquiries } from "@/controllers/inquiry.controller";
import { ChatWorkspace } from "@/views/chat/ChatWorkspace";

export const dynamic = "force-dynamic";

export default async function MessagesPage(context: {
  searchParams: Promise<{ id?: string }>;
}) {
  const session = await getSessionContext();
  if (!session) redirect("/auth");

  const { id } = await context.searchParams;
  const inquiries = await handleListMyInquiries(session.userId);

  return (
    <ChatWorkspace
      currentUserId={session.userId}
      initialInquiries={inquiries}
      initialSelectedId={id}
      realtimeUrl={process.env.NEON_REALTIME_URL}
    />
  );
}
