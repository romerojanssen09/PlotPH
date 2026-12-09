import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { userProfiles, listings, inquiries, messages, deletionRequests } from "@/models/schema";

export async function getUserProfile(userId: string) {
  const [profile] = await db.select().from(userProfiles).where(eq(userProfiles.userId, userId));
  return profile ?? null;
}

export async function upsertUserProfile(input: {
  userId: string;
  displayName: string;
  email: string;
  role?: "user" | "admin";
}) {
  const existing = await getUserProfile(input.userId);
  if (existing) {
    const [updated] = await db
      .update(userProfiles)
      .set({
        displayName: input.displayName,
        email: input.email,
        updatedAt: new Date(),
      })
      .where(eq(userProfiles.userId, input.userId))
      .returning();
    return updated;
  }

  const now = new Date();
  const [created] = await db
    .insert(userProfiles)
    .values({
      userId: input.userId,
      displayName: input.displayName,
      email: input.email,
      role: input.role ?? "user",
      privacyConsentAt: now,
      termsConsentAt: now,
    })
    .returning();
  return created;
}

export async function exportUserData(userId: string) {
  const profile = await getUserProfile(userId);
  const userListings = await db.select().from(listings).where(eq(listings.ownerId, userId));
  const buyerInquiries = await db.select().from(inquiries).where(eq(inquiries.buyerId, userId));
  const sellerInquiries = await db.select().from(inquiries).where(eq(inquiries.sellerId, userId));
  const userMessages = await db.select().from(messages).where(eq(messages.senderId, userId));

  return {
    exportedAt: new Date().toISOString(),
    profile,
    listings: userListings,
    inquiriesAsBuyer: buyerInquiries,
    inquiriesAsSeller: sellerInquiries,
    messagesSent: userMessages,
  };
}

export async function deleteUserData(userId: string) {
  await db.delete(listings).where(eq(listings.ownerId, userId));
  await db.delete(inquiries).where(eq(inquiries.buyerId, userId));
  await db.delete(userProfiles).where(eq(userProfiles.userId, userId));
}

export async function getLatestDeletionRequest(userId: string) {
  const [row] = await db
    .select()
    .from(deletionRequests)
    .where(eq(deletionRequests.userId, userId))
    .orderBy(desc(deletionRequests.createdAt))
    .limit(1);
  return row ?? null;
}

export async function createDeletionRequest(input: {
  userId: string;
  userEmail: string;
  userDisplayName: string;
  reason?: string;
}) {
  const existing = await getLatestDeletionRequest(input.userId);
  if (existing && existing.status === "pending") {
    return existing;
  }

  const [created] = await db
    .insert(deletionRequests)
    .values({
      userId: input.userId,
      userEmail: input.userEmail,
      userDisplayName: input.userDisplayName,
      reason: input.reason ?? null,
      status: "pending",
    })
    .returning();
  return created;
}

export async function cancelPendingDeletionRequest(userId: string) {
  await db
    .delete(deletionRequests)
    .where(and(eq(deletionRequests.userId, userId), eq(deletionRequests.status, "pending")));
}

export async function updateUserProfile(
  userId: string,
  input: { displayName: string; phoneNumber: string | null }
) {
  const [updated] = await db
    .update(userProfiles)
    .set({
      displayName: input.displayName,
      phoneNumber: input.phoneNumber,
      updatedAt: new Date(),
    })
    .where(eq(userProfiles.userId, userId))
    .returning();
  return updated ?? null;
}
