import { redirect } from "next/navigation";
import { getSessionContext } from "@/controllers/session.controller";
import { handleListDeletionRequests, handleListModerationQueue } from "@/controllers/admin.controller";
import { AdminConsoleView } from "@/views/admin/AdminConsoleView";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await getSessionContext();
  if (!session) redirect("/auth");
  if (session.role !== "admin") redirect("/");

  const [queue, deletionRequests] = await Promise.all([
    handleListModerationQueue(),
    handleListDeletionRequests(),
  ]);

  return (
    <AdminConsoleView
      initialListings={queue}
      initialDeletionRequests={deletionRequests}
    />
  );
}
