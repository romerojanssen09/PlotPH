import "server-only";
import { z } from "zod";
import {
  listDeletionRequests,
  listModerationQueue,
  moderateListing,
  processDeletionRequest,
} from "@/models/admin.model";

const moderationSchema = z
  .object({
    listingId: z.string().uuid(),
    action: z.enum(["approved", "rejected"]),
    notes: z.string().trim().max(1000).optional().default(""),
  })
  .refine((data) => data.action === "approved" || data.notes.length >= 3, {
    message: "Please provide a reason when rejecting a listing.",
    path: ["notes"],
  });

export async function handleListModerationQueue(status?: "pending" | "approved" | "rejected") {
  return listModerationQueue(status);
}

export async function handleModerateListing(adminId: string, rawBody: unknown) {
  const parsed = moderationSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "Please provide a reason when rejecting.");
  }

  const finalNotes =
    parsed.data.notes.trim() ||
    (parsed.data.action === "approved" ? "Approved and published." : "");

  return moderateListing({
    listingId: parsed.data.listingId,
    adminId,
    action: parsed.data.action,
    notes: finalNotes,
  });
}

export async function handleListDeletionRequests() {
  return listDeletionRequests();
}

export async function handleProcessDeletionRequest(adminId: string, rawBody: unknown) {
  const schema = z
    .object({
      requestId: z.string().uuid(),
      action: z.enum(["completed", "declined"]),
      notes: z.string().trim().max(1000).optional().default(""),
    })
    .refine((data) => data.action === "completed" || data.notes.length >= 3, {
      message: "Please provide a reason when declining a deletion request.",
      path: ["notes"],
    });
  const parsed = schema.safeParse(rawBody);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "Please include a reason when declining.");
  }

  const finalNotes =
    parsed.data.notes.trim() ||
    (parsed.data.action === "completed" ? "Account data deletion confirmed." : "");

  return processDeletionRequest({
    requestId: parsed.data.requestId,
    adminId,
    action: parsed.data.action,
    notes: finalNotes,
  });
}
