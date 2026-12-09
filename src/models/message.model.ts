import "server-only";
import { asc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { messages, inquiries } from "@/models/schema";

export async function listMessagesForInquiry(inquiryId: string) {
  return db
    .select()
    .from(messages)
    .where(eq(messages.inquiryId, inquiryId))
    .orderBy(asc(messages.createdAt));
}

export function buildMessagesLiveQuery(inquiryId: string) {
  return db
    .select()
    .from(messages)
    .where(eq(messages.inquiryId, inquiryId))
    .orderBy(asc(messages.createdAt));
}

export async function insertMessageWithTxid(input: {
  inquiryId: string;
  senderId: string;
  body: string;
  offerPricePhp?: number;
  attachedGeojson?: unknown;
}) {
  const txid = sql<string>`pg_current_xact_id()::text`;
  const [inserted] = await db
    .insert(messages)
    .values({
      inquiryId: input.inquiryId,
      senderId: input.senderId,
      body: input.body,
      offerPricePhp: input.offerPricePhp ?? null,
      attachedGeojson: input.attachedGeojson ?? null,
    })
    .returning({
      id: messages.id,
      txid,
    });

  await db
    .update(inquiries)
    .set({ updatedAt: new Date() })
    .where(eq(inquiries.id, input.inquiryId));

  return inserted;
}
