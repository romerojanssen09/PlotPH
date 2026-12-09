import "server-only";
import crypto from "node:crypto";
import sharp from "sharp";
import { putWebpObject, putVerificationFileObject, getObjectBuffer } from "@/lib/storage";

const ALLOWED_IMAGE_MIME = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);

const ALLOWED_DOC_MIME: Record<string, string> = {
  "application/pdf": "pdf",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
};

const MAX_BYTES = 15 * 1024 * 1024; // 15 MB per file

export async function processAndUploadPhoto(input: {
  file: File;
  ownerId: string;
  visibility: "public" | "verification";
}): Promise<{ objectKey: string; sizeBytes: number; isDocument: boolean }> {
  if (input.file.size > MAX_BYTES) {
    throw new Error("Each file must be 15 MB or smaller.");
  }

  const rawBuffer = Buffer.from(await input.file.arrayBuffer());

  if (input.visibility === "verification" && ALLOWED_DOC_MIME[input.file.type]) {
    const ext = ALLOWED_DOC_MIME[input.file.type];
    const objectKey = `listings/${input.ownerId}/verification/${crypto.randomUUID()}.${ext}`;
    await putVerificationFileObject(objectKey, rawBuffer, input.file.type);
    return {
      objectKey,
      sizeBytes: rawBuffer.byteLength,
      isDocument: true,
    };
  }

  if (!ALLOWED_IMAGE_MIME.has(input.file.type)) {
    throw new Error(
      input.visibility === "verification"
        ? "Please upload an image (JPG, PNG) or document (PDF, DOC, DOCX)."
        : "Please upload a valid photo (JPG, PNG, or standard camera image)."
    );
  }

  // Convert to WebP, resize down to max 1600px, and strip EXIF/GPS metadata for privacy
  const webpBuffer = await sharp(rawBuffer)
    .rotate()
    .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();

  const objectKey = `listings/${input.ownerId}/${input.visibility}/${crypto.randomUUID()}.webp`;
  await putWebpObject(objectKey, webpBuffer);

  return {
    objectKey,
    sizeBytes: webpBuffer.byteLength,
    isDocument: false,
  };
}

export async function fetchStoredMedia(key: string) {
  if (!key.startsWith("listings/") || key.includes("..")) {
    throw new Error("INVALID_KEY");
  }
  return getObjectBuffer(key);
}
