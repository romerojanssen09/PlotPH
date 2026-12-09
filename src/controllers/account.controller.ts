import "server-only";
import { z } from "zod";
import {
  cancelPendingDeletionRequest,
  createDeletionRequest,
  exportUserData,
  getLatestDeletionRequest,
  updateUserProfile,
} from "@/models/user.model";

export async function handleExportAccountData(userId: string) {
  return exportUserData(userId);
}

export async function handleGetDeletionStatus(userId: string) {
  return getLatestDeletionRequest(userId);
}

export async function handleRequestDeletion(
  user: { userId: string; email: string; displayName: string },
  rawBody: unknown
) {
  const schema = z.object({
    reason: z.string().trim().max(500).optional(),
  });
  const parsed = schema.safeParse(rawBody ?? {});
  return createDeletionRequest({
    userId: user.userId,
    userEmail: user.email,
    userDisplayName: user.displayName,
    reason: parsed.success ? parsed.data.reason : undefined,
  });
}

export async function handleCancelDeletionRequest(userId: string) {
  await cancelPendingDeletionRequest(userId);
  return { cancelled: true };
}

export async function handleUpdateProfile(userId: string, rawBody: unknown) {
  const schema = z.object({
    displayName: z.string().trim().min(2, "Display name must be at least 2 characters.").max(80),
    phoneNumber: z
      .string()
      .trim()
      .max(30, "Contact number is too long.")
      .optional()
      .or(z.literal("")),
  });
  const parsed = schema.safeParse(rawBody);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "Invalid profile details.");
  }
  const normalizedPhone = parsed.data.phoneNumber?.trim() || null;
  return updateUserProfile(userId, {
    displayName: parsed.data.displayName,
    phoneNumber: normalizedPhone,
  });
}
