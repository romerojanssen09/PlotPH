import "server-only";
import { z } from "zod";
import * as turf from "@turf/turf";
import type { Feature, Polygon } from "geojson";
import { checkBoundaryExceed, unionPolygons, validateLotPolygon } from "@/lib/geometry";
import { realtime } from "@/lib/realtime";
import { getListingById } from "@/models/listing.model";
import {
  computeOriginalAskingPhp,
  createInquiryWithInitialMessage,
  getInquiryForMember,
  listAcceptedReservationsForListing,
  listInquiriesForUser,
  markInquiryRead,
  updateInquiryStatus,
} from "@/models/inquiry.model";
import {
  buildMessagesLiveQuery,
  insertMessageWithTxid,
  listMessagesForInquiry,
} from "@/models/message.model";

const createInquirySchema = z.object({
  listingId: z.string().uuid(),
  selectionMode: z.enum(["blocks", "custom_draw"]),
  selectedBlockIds: z.array(z.string().uuid()).default([]),
  customPoints: z.array(z.tuple([z.number(), z.number()])).optional(),
  offerPricePhp: z.number().positive().optional(),
  message: z.string().trim().min(3, "Please include a message for the landowner.").max(2000),
  consentAccepted: z.literal(true, {
    errorMap: () => ({ message: "Please confirm the inquiry privacy consent checkbox." }),
  }),
});

export async function handleCreateInquiry(buyerId: string, rawBody: unknown) {
  const parsed = createInquirySchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "Please check your inquiry.");
  }

  const data = parsed.data;
  const listing = await getListingById(data.listingId, false);
  if (!listing || listing.status !== "approved") {
    throw new Error("This listing is not currently available.");
  }
  if (listing.ownerId === buyerId) {
    throw new Error("You cannot send an inquiry on your own land listing.");
  }
  const portionBlocks = listing.blocks.filter((b) => b.saleMode !== "blocks_only");
  if (data.selectionMode === "custom_draw" && portionBlocks.length === 0) {
    throw new Error("This listing is sold by whole blocks only. Please select one or more blocks.");
  }

  const landownerPolygons = portionBlocks.map((b) => b.geojson as Feature<Polygon>);

  const reservations = await listAcceptedReservationsForListing(listing.id);
  const soldBlockIdSet = new Set(
    reservations
      .filter((r) => r.selectionMode === "blocks")
      .flatMap((r) => r.selectedBlockIds)
  );

  let selectedGeojson: unknown;
  let selectedAreaSqm = 0;

  if (data.selectionMode === "blocks") {
    const chosen = listing.blocks.filter((b) => data.selectedBlockIds.includes(b.id));
    if (chosen.length === 0) {
      throw new Error("Select at least one available block to send an inquiry.");
    }
    if (chosen.some((b) => soldBlockIdSet.has(b.id))) {
      throw new Error("One or more selected blocks are already reserved or sold.");
    }
    selectedAreaSqm = chosen.reduce((sum, b) => sum + b.areaSqm, 0);
    selectedGeojson = unionPolygons(chosen.map((b) => b.geojson as Feature<Polygon>));
  } else {
    const polyCheck = validateLotPolygon(data.customPoints || []);
    if (!polyCheck.valid || !polyCheck.polygon) {
      throw new Error(polyCheck.reason || "Invalid boundary drawn.");
    }
    const exceedCheck = checkBoundaryExceed(polyCheck.polygon, landownerPolygons);
    if (exceedCheck.exceeds) {
      throw new Error(
        `Your drawn area extends ${Math.round(exceedCheck.overflowSqm)} sqm outside the landowner's available boundary. Please clip or redraw inside the boundary.`
      );
    }
    const reservedGeometries: Feature<Polygon>[] = [
      ...listing.blocks
        .filter((b) => soldBlockIdSet.has(b.id))
        .map((b) => b.geojson as Feature<Polygon>),
      ...reservations
        .filter((r) => r.selectionMode === "custom_draw")
        .map((r) => r.selectedGeojson as Feature<Polygon>),
    ];
    for (const reserved of reservedGeometries) {
      try {
        const hit = turf.intersect(turf.featureCollection([polyCheck.polygon, reserved]));
        if (hit && turf.area(hit) > 1) {
          throw new Error(
            "Your drawn area overlaps a block or portion that has already been reserved or sold."
          );
        }
      } catch (err) {
        if (err instanceof Error && err.message.includes("overlaps")) throw err;
      }
    }
    selectedGeojson = polyCheck.polygon;
    selectedAreaSqm = exceedCheck.selectedAreaSqm;
  }

  return createInquiryWithInitialMessage({
    listingId: listing.id,
    buyerId,
    sellerId: listing.ownerId,
    selectionMode: data.selectionMode,
    selectedBlockIds: data.selectedBlockIds,
    selectedGeojson,
    selectedAreaSqm,
    offerPricePhp: data.offerPricePhp,
    initialMessage: data.message,
  });
}

export async function handleListMyInquiries(userId: string) {
  return listInquiriesForUser(userId);
}

export async function handleGetInquiryThread(inquiryId: string, userId: string) {
  const inquiry = await getInquiryForMember(inquiryId, userId);
  if (!inquiry) return null;
  await markInquiryRead(inquiryId, userId);
  const listing = await getListingById(inquiry.listingId, false);
  const threadMessages = await listMessagesForInquiry(inquiryId);
  const originalPricePhp = computeOriginalAskingPhp(inquiry, listing?.blocks ?? []);
  return {
    inquiry: { ...inquiry, originalPricePhp },
    listing,
    messages: threadMessages,
  };
}

export async function handleSealInquiryMessages(inquiryId: string, userId: string) {
  const inquiry = await getInquiryForMember(inquiryId, userId);
  if (!inquiry) throw new Error("FORBIDDEN");
  return realtime.seal({ query: buildMessagesLiveQuery(inquiryId) });
}

export async function handleSendMessage(
  inquiryId: string,
  senderId: string,
  rawBody: unknown
) {
  const inquiry = await getInquiryForMember(inquiryId, senderId);
  if (!inquiry) throw new Error("FORBIDDEN");

  const schema = z.object({
    body: z.string().trim().min(1, "Message cannot be empty.").max(2000),
    offerPricePhp: z.number().positive().optional(),
    statusUpdate: z.enum(["countered", "accepted", "declined", "open"]).optional(),
  });

  const parsed = schema.safeParse(rawBody);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "Invalid message.");
  }

  const result = await insertMessageWithTxid({
    inquiryId,
    senderId,
    body: parsed.data.body,
    offerPricePhp: parsed.data.offerPricePhp,
  });

  if (parsed.data.statusUpdate) {
    await updateInquiryStatus(inquiryId, parsed.data.statusUpdate, parsed.data.offerPricePhp);
  } else if (parsed.data.offerPricePhp !== undefined) {
    await updateInquiryStatus(inquiryId, "countered", parsed.data.offerPricePhp);
  }
  await markInquiryRead(inquiryId, senderId);

  return result;
}
