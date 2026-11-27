import { NextRequest, NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { err, handleError, HttpError, requireAuth } from "@/lib/server";
import { getVendorAuth } from "@/lib/vendor-server";

export const dynamic = "force-dynamic";

const MAX_BYTES = 8 * 1024 * 1024; // 8MB
const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/heic", "application/pdf", "audio/webm", "audio/wav", "audio/m4a", "video/mp4"];

/**
 * Shared upload endpoint. Files land in /public/uploads/{firmId}/ (PRD FI-05 path convention).
 * Vendor partner sessions (Vendor App) upload to /public/uploads/vendor-{vendorId}/ instead.
 */
export async function POST(req: NextRequest) {
  try {
    // Team-user session first; fall back to the vendor partner session.
    let dirName: string;
    try {
      const auth = await requireAuth();
      dirName = auth.firm.id;
    } catch (e) {
      if (e instanceof HttpError && e.status === 401) {
        const vendorAuth = await getVendorAuth();
        if (vendorAuth) {
          dirName = `vendor-${vendorAuth.vendor.id}`;
        } else {
          return err("UNAUTHORIZED", "Sign in required", 401);
        }
      } else {
        throw e;
      }
    }

    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return err("INVALID_INPUT", "Attach a file in the 'file' field", 400);
    }
    if (file.size === 0) return err("INVALID_INPUT", "The selected file is empty", 400);
    if (file.size > MAX_BYTES) {
      return err("PAYLOAD_TOO_LARGE", "Files must be 8 MB or smaller. Compress and retry.", 413);
    }
    const mime = file.type || "application/octet-stream";
    if (!ALLOWED.includes(mime)) {
      return err("INVALID_INPUT", "Only photos (JPEG/PNG/WebP/HEIC), PDFs, audio (WebM/WAV/M4A) and MP4 are allowed", 400);
    }

    const ext = mime.split("/")[1]?.replace(";base64", "") || "bin";
    const safeExt = ext.replace(/[^a-z0-9]/gi, "").slice(0, 5) || "bin";
    const dir = path.join(process.cwd(), "public", "uploads", dirName);
    await mkdir(dir, { recursive: true });
    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${safeExt}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    await writeFile(path.join(dir, fileName), buffer);

    return NextResponse.json({ url: `/uploads/${dirName}/${fileName}`, sizeBytes: file.size, mimeType: mime });
  } catch (e) {
    return handleError(e);
  }
}
