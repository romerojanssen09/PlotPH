import "server-only";
import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { listings, landBlocks, listingPhotos, userProfiles } from "@/models/schema";

export async function listApprovedListings() {
  const rows = await db
    .select()
    .from(listings)
    .where(eq(listings.status, "approved"))
    .orderBy(desc(listings.createdAt));

  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const blocks = await db.select().from(landBlocks).where(inArray(landBlocks.listingId, ids));
  const photos = await db.select().from(listingPhotos).where(inArray(listingPhotos.listingId, ids));

  return rows.map((listing) => ({
    ...listing,
    blocks: blocks.filter((b) => b.listingId === listing.id),
    photos: photos.filter((p) => p.listingId === listing.id && p.visibility === "public"),
  }));
}

export async function listUserListings(ownerId: string) {
  const rows = await db
    .select()
    .from(listings)
    .where(eq(listings.ownerId, ownerId))
    .orderBy(desc(listings.createdAt));

  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const blocks = await db.select().from(landBlocks).where(inArray(landBlocks.listingId, ids));
  const photos = await db.select().from(listingPhotos).where(inArray(listingPhotos.listingId, ids));

  return rows.map((listing) => ({
    ...listing,
    blocks: blocks.filter((b) => b.listingId === listing.id),
    photos: photos.filter((p) => p.listingId === listing.id),
  }));
}

export async function getListingById(id: string, includeVerificationPhotos = false) {
  const [listing] = await db.select().from(listings).where(eq(listings.id, id));
  if (!listing) return null;

  const blocks = await db.select().from(landBlocks).where(eq(landBlocks.listingId, id));
  const allPhotos = await db
    .select()
    .from(listingPhotos)
    .where(eq(listingPhotos.listingId, id))
    .orderBy(listingPhotos.sortOrder);

  const [owner] = await db
    .select({
      displayName: userProfiles.displayName,
      phoneNumber: userProfiles.phoneNumber,
    })
    .from(userProfiles)
    .where(eq(userProfiles.userId, listing.ownerId));

  const photos = includeVerificationPhotos
    ? allPhotos
    : allPhotos.filter((p) => p.visibility === "public");

  return {
    ...listing,
    ownerDisplayName: owner?.displayName ?? null,
    ownerPhoneNumber: owner?.phoneNumber ?? null,
    blocks,
    photos,
  };
}

export async function createListingWithBlocks(input: {
  ownerId: string;
  title: string;
  description: string;
  province: string;
  cityMunicipality: string;
  barangay?: string;
  saleMode: "blocks_only" | "allow_portions";
  pricingMode: "per_block" | "per_sqm";
  centerLat: number;
  centerLng: number;
  blocks: Array<{
    label: string;
    geojson: unknown;
    areaSqm: number;
    pricePhp: number;
    pricingMode: "per_block" | "per_sqm";
    saleMode: "blocks_only" | "allow_portions";
    notes?: string;
  }>;
  photos: Array<{
    objectKey: string;
    visibility: "public" | "verification";
    altText: string;
    sortOrder: number;
  }>;
}) {
  const [created] = await db
    .insert(listings)
    .values({
      ownerId: input.ownerId,
      title: input.title,
      description: input.description,
      province: input.province,
      cityMunicipality: input.cityMunicipality,
      barangay: input.barangay ?? null,
      saleMode: input.saleMode,
      pricingMode: input.pricingMode,
      centerLat: input.centerLat,
      centerLng: input.centerLng,
      status: "pending",
      consentAcceptedAt: new Date(),
    })
    .returning();

  if (input.blocks.length > 0) {
    await db.insert(landBlocks).values(
      input.blocks.map((b) => ({
        listingId: created.id,
        label: b.label,
        geojson: b.geojson,
        areaSqm: b.areaSqm,
        pricePhp: b.pricePhp,
        pricingMode: b.pricingMode,
        saleMode: b.saleMode,
        notes: b.notes ?? null,
      }))
    );
  }

  if (input.photos.length > 0) {
    await db.insert(listingPhotos).values(
      input.photos.map((p) => ({
        listingId: created.id,
        objectKey: p.objectKey,
        visibility: p.visibility,
        altText: p.altText,
        sortOrder: p.sortOrder,
      }))
    );
  }

  return getListingById(created.id, true);
}

export async function updateListingWithBlocks(input: {
  listingId: string;
  ownerId: string;
  title: string;
  description: string;
  province: string;
  cityMunicipality: string;
  barangay?: string;
  saleMode: "blocks_only" | "allow_portions";
  pricingMode: "per_block" | "per_sqm";
  centerLat: number;
  centerLng: number;
  status: "pending" | "approved";
  blocks: Array<{
    label: string;
    geojson: unknown;
    areaSqm: number;
    pricePhp: number;
    pricingMode: "per_block" | "per_sqm";
    saleMode: "blocks_only" | "allow_portions";
    notes?: string;
  }>;
  photos: Array<{
    objectKey: string;
    visibility: "public" | "verification";
    altText: string;
    sortOrder: number;
  }>;
}) {
  await db
    .update(listings)
    .set({
      title: input.title,
      description: input.description,
      province: input.province,
      cityMunicipality: input.cityMunicipality,
      barangay: input.barangay ?? null,
      saleMode: input.saleMode,
      pricingMode: input.pricingMode,
      centerLat: input.centerLat,
      centerLng: input.centerLng,
      status: input.status,
      updatedAt: new Date(),
    })
    .where(eq(listings.id, input.listingId));

  await db.delete(landBlocks).where(eq(landBlocks.listingId, input.listingId));
  if (input.blocks.length > 0) {
    await db.insert(landBlocks).values(
      input.blocks.map((b) => ({
        listingId: input.listingId,
        label: b.label,
        geojson: b.geojson,
        areaSqm: b.areaSqm,
        pricePhp: b.pricePhp,
        pricingMode: b.pricingMode,
        saleMode: b.saleMode,
        notes: b.notes ?? null,
      }))
    );
  }

  await db.delete(listingPhotos).where(eq(listingPhotos.listingId, input.listingId));
  if (input.photos.length > 0) {
    await db.insert(listingPhotos).values(
      input.photos.map((p) => ({
        listingId: input.listingId,
        objectKey: p.objectKey,
        visibility: p.visibility,
        altText: p.altText,
        sortOrder: p.sortOrder,
      }))
    );
  }

  return getListingById(input.listingId, true);
}
