import { redirect } from "next/navigation";
import { getSessionContext } from "@/controllers/session.controller";
import { SellLandView } from "@/views/listings/SellLandView";

export const dynamic = "force-dynamic";

export default async function SellPage() {
  const session = await getSessionContext();
  if (!session) redirect("/auth");
  return <SellLandView />;
}
