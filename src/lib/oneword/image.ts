// Client-side image prep: type/size checks and resize to max 1600px on the long edge.
export const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_BYTES = 5 * 1024 * 1024;
const MAX_EDGE = 1600;

export function checkFile(file: File): string | null {
  if (!ALLOWED_TYPES.includes(file.type)) return "Only JPG, PNG or WebP pictures, please!";
  if (file.size > MAX_BYTES) return "That picture is over 5 MB. Try a smaller one!";
  return null;
}

export async function compressImage(file: File): Promise<{ blob: Blob; ext: "jpg" | "png" | "webp" }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const type = file.type === "image/png" ? "image/png" : file.type === "image/webp" ? "image/webp" : "image/jpeg";
  const blob = await new Promise<Blob>((res, rej) =>
    canvas.toBlob((b) => (b ? res(b) : rej(new Error("compress failed"))), type, 0.85),
  );
  const ext = type === "image/png" ? "png" : type === "image/webp" ? "webp" : "jpg";
  // Keep the original if compressing made it bigger and it already fits.
  if (blob.size > file.size && scale === 1) return { blob: file, ext };
  return { blob, ext };
}
