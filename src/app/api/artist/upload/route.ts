import { NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { getSessionUser } from "@/lib/admin-auth";
import { acceptedApplicationIdForEmail, ensureArtistForApplication } from "@/lib/magic";
import { heicToJpeg, isHeic } from "@/lib/heic";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX = 10 * 1024 * 1024;

export async function POST(req: Request) {
  // Access by email (any role) so a judge who also exhibits can upload too.
  const user = await getSessionUser();
  const applicationId = user ? await acceptedApplicationIdForEmail(user.email) : null;
  const artist = applicationId ? await ensureArtistForApplication(applicationId) : null;
  if (!artist) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No file" }, { status: 400 });
  if (!file.type.startsWith("image/")) {
    return NextResponse.json({ error: "Please upload an image." }, { status: 415 });
  }
  if (file.size > MAX) {
    return NextResponse.json({ error: "Image must be under 10MB." }, { status: 413 });
  }
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json({ error: "Uploads aren't configured yet." }, { status: 503 });
  }

  const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");

  // iPhone HEIC won't display in most browsers: store it as a JPEG instead.
  if (isHeic(file)) {
    let jpeg: Buffer;
    try {
      jpeg = await heicToJpeg(await file.arrayBuffer());
    } catch (e) {
      console.error("[artist upload] HEIC conversion failed:", e);
      return NextResponse.json(
        { error: "We couldn't read that photo. Please save it as a JPEG and try again." },
        { status: 415 },
      );
    }
    const name = safe.replace(/\.hei[cf]$/i, "") + ".jpg";
    const blob = await put(`artists/${artist.id}/${name}`, jpeg, {
      access: "public",
      addRandomSuffix: true,
      contentType: "image/jpeg",
    });
    return NextResponse.json({ url: blob.url });
  }

  const blob = await put(`artists/${artist.id}/${safe}`, file, {
    access: "public",
    addRandomSuffix: true,
  });
  return NextResponse.json({ url: blob.url });
}
