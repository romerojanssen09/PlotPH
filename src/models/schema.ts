import {
  pgTable,
  uuid,
  text,
  timestamp,
  doublePrecision,
  integer,
  boolean,
  jsonb,
} from "drizzle-orm/pg-core";

export const userProfiles = pgTable("user_profiles", {
  userId: text("user_id").primaryKey(),
  displayName: text("display_name").notNull(),
  email: text("email").notNull(),
  phoneNumber: text("phone_number"),
  role: text("role", { enum: ["user", "admin"] }).notNull().default("user"),
  privacyConsentAt: timestamp("privacy_consent_at", { withTimezone: true }).notNull(),
  termsConsentAt: timestamp("terms_consent_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const listings = pgTable("listings", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: text("owner_id").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  province: text("province").notNull(),
  cityMunicipality: text("city_municipality").notNull(),
  barangay: text("barangay"),
  saleMode: text("sale_mode", { enum: ["blocks_only", "allow_portions"] }).notNull().default("allow_portions"),
  pricingMode: text("pricing_mode", { enum: ["per_block", "per_sqm"] }).notNull().default("per_block"),
  status: text("status", { enum: ["pending", "approved", "rejected"] }).notNull().default("pending"),
  adminNotes: text("admin_notes"),
  reviewedBy: text("reviewed_by"),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  centerLat: doublePrecision("center_lat").notNull(),
  centerLng: doublePrecision("center_lng").notNull(),
  consentAcceptedAt: timestamp("consent_accepted_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const landBlocks = pgTable("land_blocks", {
  id: uuid("id").primaryKey().defaultRandom(),
  listingId: uuid("listing_id")
    .notNull()
    .references(() => listings.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  geojson: jsonb("geojson").notNull(),
  areaSqm: doublePrecision("area_sqm").notNull(),
  pricePhp: doublePrecision("price_php").notNull(),
  pricingMode: text("pricing_mode", { enum: ["per_block", "per_sqm"] }).notNull().default("per_block"),
  saleMode: text("sale_mode", { enum: ["blocks_only", "allow_portions"] }).notNull().default("allow_portions"),
  notes: text("notes"),
  isAvailable: boolean("is_available").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const listingPhotos = pgTable("listing_photos", {
  id: uuid("id").primaryKey().defaultRandom(),
  listingId: uuid("listing_id")
    .notNull()
    .references(() => listings.id, { onDelete: "cascade" }),
  objectKey: text("object_key").notNull(),
  visibility: text("visibility", { enum: ["public", "verification"] }).notNull().default("public"),
  altText: text("alt_text").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const inquiries = pgTable("inquiries", {
  id: uuid("id").primaryKey().defaultRandom(),
  listingId: uuid("listing_id")
    .notNull()
    .references(() => listings.id, { onDelete: "cascade" }),
  buyerId: text("buyer_id").notNull(),
  sellerId: text("seller_id").notNull(),
  selectionMode: text("selection_mode", { enum: ["blocks", "custom_draw"] }).notNull(),
  selectedBlockIds: jsonb("selected_block_ids").$type<string[]>().notNull().default([]),
  selectedGeojson: jsonb("selected_geojson").notNull(),
  selectedAreaSqm: doublePrecision("selected_area_sqm").notNull(),
  offerPricePhp: doublePrecision("offer_price_php"),
  status: text("status", { enum: ["open", "countered", "accepted", "declined"] }).notNull().default("open"),
  consentAcceptedAt: timestamp("consent_accepted_at", { withTimezone: true }).notNull(),
  buyerLastReadAt: timestamp("buyer_last_read_at", { withTimezone: true }),
  sellerLastReadAt: timestamp("seller_last_read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const messages = pgTable("messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  inquiryId: uuid("inquiry_id")
    .notNull()
    .references(() => inquiries.id, { onDelete: "cascade" }),
  senderId: text("sender_id").notNull(),
  body: text("body").notNull(),
  offerPricePhp: doublePrecision("offer_price_php"),
  attachedGeojson: jsonb("attached_geojson"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const moderationLogs = pgTable("moderation_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  listingId: uuid("listing_id")
    .notNull()
    .references(() => listings.id, { onDelete: "cascade" }),
  adminId: text("admin_id").notNull(),
  action: text("action", { enum: ["approved", "rejected"] }).notNull(),
  notes: text("notes").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const deletionRequests = pgTable("deletion_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull(),
  userEmail: text("user_email").notNull(),
  userDisplayName: text("user_display_name").notNull(),
  reason: text("reason"),
  status: text("status", { enum: ["pending", "completed", "declined"] }).notNull().default("pending"),
  adminNotes: text("admin_notes"),
  reviewedBy: text("reviewed_by"),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  userNotifiedAt: timestamp("user_notified_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
