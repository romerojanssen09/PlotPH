import "server-only";
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";

export const UPLOADS_BUCKET = "uploads";

export const storageClient = new S3Client({
  region: process.env.AWS_REGION || "us-east-2",
  endpoint: process.env.AWS_ENDPOINT_URL_S3,
  forcePathStyle: true,
});

export async function putWebpObject(key: string, body: Buffer) {
  await storageClient.send(
    new PutObjectCommand({
      Bucket: UPLOADS_BUCKET,
      Key: key,
      Body: body,
      ContentType: "image/webp",
      CacheControl: "public, max-age=31536000, immutable",
    })
  );
}

export async function putVerificationFileObject(key: string, body: Buffer, contentType: string) {
  await storageClient.send(
    new PutObjectCommand({
      Bucket: UPLOADS_BUCKET,
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: "private, no-store",
    })
  );
}

export async function getObjectBuffer(key: string) {
  const res = await storageClient.send(
    new GetObjectCommand({
      Bucket: UPLOADS_BUCKET,
      Key: key,
    })
  );
  const bytes = await res.Body?.transformToByteArray();
  return {
    bytes: bytes ? Buffer.from(bytes) : Buffer.alloc(0),
    contentType: res.ContentType || "image/webp",
  };
}

export async function deleteObjectKey(key: string) {
  await storageClient.send(
    new DeleteObjectCommand({
      Bucket: UPLOADS_BUCKET,
      Key: key,
    })
  );
}
