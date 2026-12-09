import { NextResponse } from "next/server";
import { requireUser } from "@/controllers/session.controller";
import { processAndUploadPhoto } from "@/controllers/upload.controller";

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const formData = await req.formData();
    const file = formData.get("file");
    const visibilityRaw = formData.get("visibility");
    const visibility = visibilityRaw === "verification" ? "verification" : "public";

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Please choose a photo file to upload." }, { status: 400 });
    }

    const uploaded = await processAndUploadPhoto({
      file,
      ownerId: user.userId,
      visibility,
    });

    return NextResponse.json({
      objectKey: uploaded.objectKey,
      sizeBytes: uploaded.sizeBytes,
      url: `/api/media/${uploaded.objectKey}`,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Upload failed.";
    const status = msg === "UNAUTHORIZED" ? 401 : 400;
    return NextResponse.json({ error: status === 401 ? "Please sign in to upload photos." : msg }, { status });
  }
}
