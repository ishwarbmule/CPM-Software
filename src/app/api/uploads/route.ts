import { NextRequest, NextResponse } from "next/server";
import { createHash } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { err, handleError, requireAuth, HttpError } from "@/lib/server";
import { getVendorAuth } from "@/lib/vendor-server";

export const dynamic = "force-dynamic";

const MAX_BYTES = 8 * 1024 * 1024; // 8MB
const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/heic", "application/pdf", "audio/webm", "audio/wav", "audio/m4a", "video/mp4"];

const CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME;
const CLOUD_KEY = process.env.CLOUDINARY_API_KEY;
const CLOUD_SECRET = process.env.CLOUDINARY_API_SECRET;
const useCloudinary = Boolean(CLOUD_NAME && CLOUD_KEY && CLOUD_SECRET);

/**
 * Shared upload endpoint.
 *
 * Cloudinary mode (CLOUDINARY_* env vars set): binary goes to Cloudinary under
 * decpm/{firmId}/ (or decpm/vendor-{vendorId}/ for Vendor App sessions) and the
 * absolute CDN URL is stored in the database. Works on any host (Vercel etc.).
 *
 * Fallback mode (no Cloudinary env): files land in /public/uploads/{dirName}/
 * exactly as before, so local-only development keeps working.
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

    if (useCloudinary) {
      // ---- Cloudinary (signed direct REST upload) ----
      const rand = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const resourceType = mime === "application/pdf" ? "raw" : mime.startsWith("video/") || mime.startsWith("audio/") ? "video" : "image";
      const publicId = resourceType === "raw" ? `decpm/${dirName}/${rand}.pdf` : `decpm/${dirName}/${rand}`;
      const timestamp = Math.floor(Date.now() / 1000);
      const toSign = `public_id=${publicId}&timestamp=${timestamp}`;
      const signature = createHash("sha1").update(toSign + CLOUD_SECRET).digest("hex");

      const cloudForm = new FormData();
      cloudForm.append("file", file);
      cloudForm.append("public_id", publicId);
      cloudForm.append("api_key", CLOUD_KEY!);
      cloudForm.append("timestamp", String(timestamp));
      cloudForm.append("signature", signature);

      const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/${resourceType}/upload`, {
        method: "POST",
        body: cloudForm,
      });
      const json: any = await res.json();
      if (!res.ok || !json.secure_url) {
        console.error("Cloudinary upload failed:", JSON.stringify(json));
        return err("UPLOAD_FAILED", "Cloud storage rejected the upload. Please retry.", 502);
      }
      return NextResponse.json({ url: json.secure_url, sizeBytes: file.size, mimeType: mime });
    }

    // ---- Local disk fallback (no Cloudinary env configured) ----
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
