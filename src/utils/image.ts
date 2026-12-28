/**
 * Insert a Cloudinary delivery transformation so lists download a
 * small thumbnail instead of the full-size photo. Non-Cloudinary
 * URLs (local previews, other hosts) pass through unchanged.
 */
export function cloudinaryThumb(
  url: string | null | undefined,
  width: number,
  height = width,
): string | undefined {
  if (!url) return undefined;
  const marker = "/image/upload/";
  const index = url.indexOf(marker);
  if (index === -1 || !url.includes("res.cloudinary.com")) return url;
  const rest = url.slice(index + marker.length);
  // Already transformed (starts with a transformation segment, not a version).
  if (/^[a-z]+_[^/]+\//.test(rest) && !/^v\d+\//.test(rest)) return url;
  const transform = `w_${width},h_${height},c_fill,g_auto,f_auto,q_auto`;
  return `${url.slice(0, index + marker.length)}${transform}/${rest}`;
}

/**
 * Downscale + re-encode a picked photo before upload so a 5 MB phone
 * photo becomes a few hundred KB. Falls back to the original file
 * whenever decoding/canvas is unavailable or would not help.
 */
export async function compressImageFile(
  file: File | Blob,
  maxDimension = 1080,
  quality = 0.82,
): Promise<File | Blob> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  if (file.size < 300_000) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size < 800_000) { bitmap.close(); return file; }
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) { bitmap.close(); return file; }
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", quality));
    if (!blob || blob.size >= file.size) return file;
    const name = file instanceof File ? file.name.replace(/\.[^.]+$/, "") + ".jpg" : "photo.jpg";
    return new File([blob], name, { type: "image/jpeg" });
  } catch {
    return file;
  }
}
