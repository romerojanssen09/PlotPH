import "server-only";
import { and, desc, eq, inArray, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { inquiries, messages, listings, landBlocks } from "@/models/schema";

export function computeOriginalAskingPhp(
  inquiry: {
    selectionMode: "blocks" | "custom_draw";
    selectedBlockIds: string[];
    selectedAreaSqm: number;
  },
  blocks: Array<{
    id: string;
    areaSqm: number;
    pricePhp: number;
    saleMode?: "blocks_only" | "allow_portions";
  }>
): number | null {
  if (blocks.length === 0) return null;
  if (inquiry.selectionMode === "blocks") {
    const chosen = blocks.filter((b) => inquiry.selectedBlockIds.includes(b.id));
    if (chosen.length === 0) return null;
    return Math.round(chosen.reduce((sum, b) => sum + b.pricePhp, 0));
  }
  const portionBlocks = blocks.filter((b) => b.saleMode !== "blocks_only");
  const source = portionBlocks.length > 0 ? portionBlocks : blocks;
  const totalArea = source.reduce((s, b) => s + b.areaSqm, 0);
  const totalPrice = source.reduce((s, b) => s + b.pricePhp, 0);
  if (totalArea <= 0 || totalPrice <= 0) return null;
  return Math.round(inquiry.selectedAreaSqm * (totalPrice / totalArea));
}

export async function createInquiryWithInitialMessage(input: {
  listingId: string;
  buyerId: string;
  sellerId: string;
  selectionMode: "blocks" | "custom_draw";
  selectedBlockIds: string[];
  selectedGeojson: unknown;
  selectedAreaSqm: number;
  offerPricePhp?: number;
  initialMessage: string;
}) {
  const [inquiry] = await db
    .insert(inquiries)
    .values({
      listingId: input.listingId,
      buyerId: input.buyerId,
      sellerId: input.sellerId,
      selectionMode: input.selectionMode,
      selectedBlockIds: input.selectedBlockIds,
      selectedGeojson: input.selectedGeojson,
      selectedAreaSqm: input.selectedAreaSqm,
      offerPricePhp: input.offerPricePhp ?? null,
      status: "open",
      consentAcceptedAt: new Date(),
      buyerLastReadAt: new Date(),
    })
    .returning();

  await db.insert(messages).values({
    inquiryId: inquiry.id,
    senderId: input.buyerId,
    body: input.initialMessage,
    offerPricePhp: input.offerPricePhp ?? null,
    attachedGeojson: input.selectedGeojson,
  });

  return inquiry;
}

export async function listInquiriesForUser(userId: string) {
  const rows = await db
    .select({
      inquiry: inquiries,
      listingTitle: listings.title,
      listingCity: listings.cityMunicipality,
      listingProvince: listings.province,
    })
    .from(inquiries)
    .innerJoin(listings, eq(inquiries.listingId, listings.id))
    .where(or(eq(inquiries.buyerId, userId), eq(inquiries.sellerId, userId)))
    .orderBy(desc(inquiries.updatedAt));

  const listingIds = Array.from(new Set(rows.map((r) => r.inquiry.listingId)));
  const allBlocks =
    listingIds.length > 0
      ? await db.select().from(landBlocks).where(inArray(landBlocks.listingId, listingIds))
      : [];

  return rows.map((r) => {
    const blocks = allBlocks.filter((b) => b.listingId === r.inquiry.listingId);
    const originalPricePhp = computeOriginalAskingPhp(r.inquiry, blocks);
    return {
      ...r.inquiry,
      listingTitle: r.listingTitle,
      listingCity: r.listingCity,
      listingProvince: r.listingProvince,
      originalPricePhp,
    };
  });
}

export async function markInquiryRead(inquiryId: string, userId: string) {
  const [row] = await db.select().from(inquiries).where(eq(inquiries.id, inquiryId));
  if (!row) return;
  const now = new Date();
  if (row.buyerId === userId) {
    await db.update(inquiries).set({ buyerLastReadAt: now }).where(eq(inquiries.id, inquiryId));
  } else if (row.sellerId === userId) {
    await db.update(inquiries).set({ sellerLastReadAt: now }).where(eq(inquiries.id, inquiryId));
  }
}

export async function listAcceptedReservationsForListing(listingId: string) {
  return db
    .select({
      id: inquiries.id,
      selectionMode: inquiries.selectionMode,
      selectedBlockIds: inquiries.selectedBlockIds,
      selectedGeojson: inquiries.selectedGeojson,
      selectedAreaSqm: inquiries.selectedAreaSqm,
    })
    .from(inquiries)
    .where(and(eq(inquiries.listingId, listingId), eq(inquiries.status, "accepted")));
}

export async function getUnreadInquiryCount(userId: string): Promise<number> {
  const result = await db.execute<{ cnt: number }>(sql`
    SELECT COUNT(DISTINCT i.id)::int AS cnt
    FROM inquiries i
    INNER JOIN messages m ON m.inquiry_id = i.id
    WHERE (i.buyer_id = ${userId} OR i.seller_id = ${userId})
      AND m.sender_id <> ${userId}
      AND m.created_at > COALESCE(
        CASE WHEN i.buyer_id = ${userId} THEN i.buyer_last_read_at ELSE i.seller_last_read_at END,
        to_timestamp(0)
      )
  `);
  return Number(result.rows[0]?.cnt ?? 0);
}

export async function getInquiryForMember(inquiryId: string, userId: string) {
  const [row] = await db.select().from(inquiries).where(eq(inquiries.id, inquiryId));
  if (!row) return null;
  if (row.buyerId !== userId && row.sellerId !== userId) return null;
  return row;
}

export async function updateInquiryStatus(
  inquiryId: string,
  status: "open" | "countered" | "accepted" | "declined",
  offerPricePhp?: number
) {
  const [updated] = await db
    .update(inquiries)
    .set({
      status,
      ...(offerPricePhp !== undefined ? { offerPricePhp } : {}),
      updatedAt: new Date(),
    })
    .where(eq(inquiries.id, inquiryId))
    .returning();
  return updated;
}
