import "server-only";
import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { listings, landBlocks, listingPhotos, moderationLogs, deletionRequests } from "@/models/schema";
import { deleteUserData } from "@/models/user.model";

export async function listModerationQueue(statusFilter?: "pending" | "approved" | "rejected") {
  const query = statusFilter
    ? db.select().from(listings).where(eq(listings.status, statusFilter)).orderBy(desc(listings.createdAt))
    : db.select().from(listings).orderBy(desc(listings.createdAt));

  const rows = await query;
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const blocks = await db.select().from(landBlocks).where(inArray(landBlocks.listingId, ids));
  const photos = await db.select().from(listingPhotos).where(inArray(listingPhotos.listingId, ids));
  const logs = await db
    .select()
    .from(moderationLogs)
    .where(inArray(moderationLogs.listingId, ids))
    .orderBy(desc(moderationLogs.createdAt));

  return rows.map((l) => ({
    ...l,
    blocks: blocks.filter((b) => b.listingId === l.id),
    photos: photos.filter((p) => p.listingId === l.id),
    logs: logs.filter((log) => log.listingId === l.id),
  }));
}

export async function moderateListing(input: {
  listingId: string;
  adminId: string;
  action: "approved" | "rejected";
  notes: string;
}) {
  const [updated] = await db
    .update(listings)
    .set({
      status: input.action,
      adminNotes: input.notes,
      reviewedBy: input.adminId,
      reviewedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(listings.id, input.listingId))
    .returning();

  await db.insert(moderationLogs).values({
    listingId: input.listingId,
    adminId: input.adminId,
    action: input.action,
    notes: input.notes,
  });

  return updated;
}

export async function listDeletionRequests() {
  return db.select().from(deletionRequests).orderBy(desc(deletionRequests.createdAt));
}

export async function processDeletionRequest(input: {
  requestId: string;
  adminId: string;
  action: "completed" | "declined";
  notes: string;
}) {
  const [reqRow] = await db
    .select()
    .from(deletionRequests)
    .where(eq(deletionRequests.id, input.requestId));

  if (!reqRow) {
    throw new Error("Deletion request not found.");
  }
  if (reqRow.status !== "pending") {
    throw new Error("This deletion request has already been processed.");
  }

  if (input.action === "completed") {
    await deleteUserData(reqRow.userId);
  }

  const now = new Date();
  const [updated] = await db
    .update(deletionRequests)
    .set({
      status: input.action,
      adminNotes: input.notes,
      reviewedBy: input.adminId,
      reviewedAt: now,
      userNotifiedAt: now,
    })
    .where(eq(deletionRequests.id, input.requestId))
    .returning();

  return updated;
}
