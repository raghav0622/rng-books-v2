import { APIError } from "@/rng-resource";
import { v4 as uuidv4 } from "uuid";

/** The most attachments one entry can have. */
export const MAX_BILLS = 5;
export const MAX_PDF_BYTES = 5 * 1024 * 1024;
const MAX_SIDE = 1600;

/** Why a file cannot be attached, or null when it can. */
export function attachmentProblem(file: Pick<File, "name" | "size" | "type">): string | null {
  if (file.type === "application/pdf") {
    return file.size > MAX_PDF_BYTES ? `${file.name} is over 5 MB.` : null;
  }
  return file.type.startsWith("image/") ? null : `${file.name} is not a photo or a PDF.`;
}

/** Picked for an entry that is not saved yet. */
export type PickedFile = { id: string; file: File };

/** Adds what can be attached to those already picked, and says why the rest cannot. */
export function addPicked(have: PickedFile[], picked: File[]): { files: PickedFile[]; problem: string | null } {
  const refused = picked.map(attachmentProblem).find(Boolean);
  const good = picked.filter((file) => !attachmentProblem(file)).map((file) => ({ id: uuidv4(), file }));
  const room = MAX_BILLS - have.length;
  return {
    files: [...have, ...good.slice(0, Math.max(0, room))],
    problem: refused ?? (good.length > room ? `An entry can have ${MAX_BILLS} attachments.` : null),
  };
}

/** Longest side 1600px, never enlarged. */
export function fitWithin(width: number, height: number, max = MAX_SIDE) {
  const scale = Math.min(1, max / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** A phone photo (4 MB and up) becomes a readable JPEG of a few hundred KB. */
export async function shrinkImage(file: File): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new APIError("This photo could not be read. Use a JPG or PNG.");
  }
  const { width, height } = fitWithin(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new APIError("This photo could not be read.");
  }
  context.fillStyle = "#fff";
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.78)
  );
  if (!blob) {
    throw new APIError("This photo could not be read.");
  }
  return blob;
}
