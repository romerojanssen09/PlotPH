import { NextResponse } from "next/server";
import { getSessionContext } from "@/controllers/session.controller";
import { fetchStoredMedia } from "@/controllers/upload.controller";

export async function GET(
  _req: Request,
  context: { params: Promise<{ key: string[] }> }
) {
  try {
    const { key } = await context.params;
    const objectKey = key.join("/");
    const parts = objectKey.split("/");
    // listings/<ownerId>/<visibility>/<filename>.webp
    const ownerId = parts[1];
    const visibility = parts[2];

    if (visibility === "verification") {
      const session = await getSessionContext();
      if (!session || (session.userId !== ownerId && session.role !== "admin")) {
        return NextResponse.json({ error: "Access denied." }, { status: 403 });
      }
    }

    const { bytes, contentType } = await fetchStoredMedia(objectKey);
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": visibility === "public" ? "public, max-age=31536000, immutable" : "private, no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "Photo not found." }, { status: 404 });
  }
}
