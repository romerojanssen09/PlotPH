import "server-only";
import { z } from "zod";
import { validateLotPolygon } from "@/lib/geometry";
import {
  createListingWithBlocks,
  getListingById,
  listApprovedListings,
  listUserListings,
  updateListingWithBlocks,
} from "@/models/listing.model";
import { listAcceptedReservationsForListing } from "@/models/inquiry.model";

const blockSchema = z.object({
  label: z.string().trim().min(1, "Each block needs a label.").max(60),
  points: z.array(z.tuple([z.number(), z.number()])).min(3),
  pricePhp: z.number().positive("Price must be greater than zero."),
  pricingMode: z.enum(["per_block", "per_sqm"]).default("per_block"),
  saleMode: z.enum(["blocks_only", "allow_portions"]).default("allow_portions"),
  notes: z.string().trim().max(400).optional(),
});

const photoSchema = z.object({
  objectKey: z.string().min(1),
  visibility: z.enum(["public", "verification"]),
  altText: z.string().trim().min(3, "Please describe each photo for accessibility.").max(200),
});

const createListingSchema = z.object({
  title: z.string().trim().min(4, "Title must be at least 4 characters.").max(120),
  description: z.string().trim().min(10, "Please describe the property.").max(3000),
  province: z.string().trim().min(2).max(80),
  cityMunicipality: z.string().trim().min(2).max(80),
  barangay: z.string().trim().max(80).optional(),
  saleMode: z.enum(["blocks_only", "allow_portions"]).default("allow_portions"),
  pricingMode: z.enum(["per_block", "per_sqm"]).default("per_block"),
  blocks: z.array(blockSchema).min(1, "Draw at least one land block on the map.").max(30),
  photos: z.array(photoSchema).min(1, "Upload at least one photo of the land.").max(15),
  consentAccepted: z.literal(true, {
    errorMap: () => ({ message: "Please confirm the submission & privacy consent checkbox." }),
  }),
});

export async function handleListApprovedListings() {
  return listApprovedListings();
}

export async function handleListMyListings(ownerId: string) {
  return listUserListings(ownerId);
}

export async function handleGetListingDetail(id: string, viewer?: { userId: string; role: "user" | "admin" } | null) {
  const listing = await getListingById(id, true);
  if (!listing) return null;

  const isOwnerOrAdmin = viewer && (viewer.userId === listing.ownerId || viewer.role === "admin");
  if (listing.status !== "approved" && !isOwnerOrAdmin) {
    return null;
  }

  const reservations = await listAcceptedReservationsForListing(id);
  const soldBlockIds = Array.from(
    new Set(
      reservations
        .filter((r) => r.selectionMode === "blocks")
        .flatMap((r) => r.selectedBlockIds)
    )
  );
  const soldPortions = reservations
    .filter((r) => r.selectionMode === "custom_draw")
    .map((r) => ({
      id: r.id,
      geojson: r.selectedGeojson,
      areaSqm: r.selectedAreaSqm,
    }));

  return {
    ...listing,
    photos: listing.photos.filter((p) => p.visibility === "public"),
    soldBlockIds,
    soldPortions,
  };
}

export async function handleCreateListing(ownerId: string, rawBody: unknown) {
  const parsed = createListingSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "Please check your listing details.");
  }

  const data = parsed.data;
  const validatedBlocks = data.blocks.map((block, idx) => {
    const check = validateLotPolygon(block.points);
    if (!check.valid || !check.polygon) {
      throw new Error(`Block "${block.label || `#${idx + 1}`}": ${check.reason}`);
    }
    return {
      label: block.label,
      geojson: check.polygon,
      areaSqm: check.areaSqm,
      pricePhp: block.pricePhp,
      pricingMode: block.pricingMode,
      saleMode: block.saleMode,
      notes: block.notes,
    };
  });

  // Compute average center from first block's first vertex
  const firstCoord = data.blocks[0].points[0];

  return createListingWithBlocks({
    ownerId,
    title: data.title,
    description: data.description,
    province: data.province,
    cityMunicipality: data.cityMunicipality,
    barangay: data.barangay,
    saleMode: data.saleMode,
    pricingMode: data.pricingMode,
    centerLng: firstCoord[0],
    centerLat: firstCoord[1],
    blocks: validatedBlocks,
    photos: data.photos.map((p, index) => ({
      ...p,
      sortOrder: index,
    })),
  });
}

export async function handleUpdateListing(listingId: string, ownerId: string, rawBody: unknown) {
  const existing = await getListingById(listingId, true);
  if (!existing) {
    throw new Error("NOT_FOUND");
  }
  if (existing.ownerId !== ownerId) {
    throw new Error("FORBIDDEN");
  }

  const parsed = createListingSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "Please check your listing details.");
  }

  const data = parsed.data;
  const validatedBlocks = data.blocks.map((block, idx) => {
    const check = validateLotPolygon(block.points);
    if (!check.valid || !check.polygon) {
      throw new Error(`Block "${block.label || `#${idx + 1}`}": ${check.reason}`);
    }
    return {
      label: block.label,
      geojson: check.polygon,
      areaSqm: check.areaSqm,
      pricePhp: block.pricePhp,
      pricingMode: block.pricingMode,
      saleMode: block.saleMode,
      notes: block.notes,
    };
  });

  // Risk-based re-approval check:
  // Text/price tweaks on an approved listing go live immediately;
  // changes to boundaries, location, or photos/docs (or editing a rejected listing) require admin review.
  const locationChanged =
    existing.province !== data.province || existing.cityMunicipality !== data.cityMunicipality;
  const oldGeometries = JSON.stringify(existing.blocks.map((b) => b.geojson));
  const newGeometries = JSON.stringify(validatedBlocks.map((b) => b.geojson));
  const boundariesChanged = oldGeometries !== newGeometries;
  const oldPhotos = JSON.stringify(existing.photos.map((p) => `${p.objectKey}:${p.visibility}`));
  const newPhotos = JSON.stringify(data.photos.map((p) => `${p.objectKey}:${p.visibility}`));
  const photosChanged = oldPhotos !== newPhotos;

  const requiresReapproval =
    existing.status !== "approved" || locationChanged || boundariesChanged || photosChanged;

  const firstCoord = data.blocks[0].points[0];
  const updated = await updateListingWithBlocks({
    listingId,
    ownerId,
    title: data.title,
    description: data.description,
    province: data.province,
    cityMunicipality: data.cityMunicipality,
    barangay: data.barangay,
    saleMode: data.saleMode,
    pricingMode: data.pricingMode,
    centerLng: firstCoord[0],
    centerLat: firstCoord[1],
    status: requiresReapproval ? "pending" : "approved",
    blocks: validatedBlocks,
    photos: data.photos.map((p, index) => ({
      ...p,
      sortOrder: index,
    })),
  });

  return { listing: updated, requiresReapproval };
}
