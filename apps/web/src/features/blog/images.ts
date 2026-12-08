"use client";

import { uploadFile } from "@/lib/upload";

// Phone photos are often 4,000 pixels wide and several megabytes. Articles never show a picture
// wider than this, so larger pictures are shrunk and saved as WebP before upload, which keeps
// pages fast on mobile data.
const MAX_WIDTH = 1600;
const QUALITY = 0.82;
const SMALL_ENOUGH = 250 * 1024;

async function decode(file: File): Promise<ImageBitmap | null> {
  try {
    return await createImageBitmap(file);
  } catch {
    return null;
  }
}

async function shrink(file: File): Promise<File> {
  const bitmap = await decode(file);
  if (!bitmap) return file;
  if (bitmap.width <= MAX_WIDTH && file.size <= SMALL_ENOUGH) {
    bitmap.close();
    return file;
  }
  const scale = Math.min(1, MAX_WIDTH / bitmap.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", QUALITY));
  // Some browsers can't write WebP and return PNG instead; keep whichever is smaller.
  if (!blob || blob.type !== "image/webp" || blob.size >= file.size) return file;
  const name = file.name.replace(/\.[^.]+$/, "") || "picture";
  return new File([blob], `${name}.webp`, { type: "image/webp" });
}

/** Shrinks the picture if needed, uploads it and returns its file id. */
export async function uploadBlogImage(file: File): Promise<string> {
  return uploadFile(await shrink(file), "BLOG_IMAGE");
}
