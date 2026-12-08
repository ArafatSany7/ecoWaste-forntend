import { apiClient } from "./client";

export interface ProofSignature {
  cloudName: string;
  apiKey: string;
  folder?: string;
  publicId?: string;
  overwrite?: boolean;
  invalidate?: boolean;
  timestamp: number;
  signature: string;
}

const UNREADABLE_IMAGE = "Couldn't read that image. Try a JPG or PNG.";

const MAX_EDGE = 1600;
const AVATAR_EDGE = 512;

async function shrink(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
    return blob && blob.size < file.size ? blob : file;
  } catch {
    return file;
  }
}

async function squareCrop(file: File): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    // Formats the browser can't decode (e.g. HEIC in Chrome) land here.
    throw new Error(UNREADABLE_IMAGE);
  }
  const side = Math.min(bitmap.width, bitmap.height);
  const edge = Math.min(AVATAR_EDGE, side);
  const canvas = document.createElement("canvas");
  canvas.width = edge;
  canvas.height = edge;
  canvas
    .getContext("2d")
    ?.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, edge, edge);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
  if (!blob) throw new Error(UNREADABLE_IMAGE);
  return blob;
}

async function sendToCloudinary(blob: Blob, name: string, sig: ProofSignature): Promise<string> {
  const body = new FormData();
  body.append("file", blob, name);
  body.append("api_key", sig.apiKey);
  body.append("timestamp", String(sig.timestamp));
  body.append("signature", sig.signature);
  // Send exactly the params the server signed.
  if (sig.folder) body.append("folder", sig.folder);
  if (sig.publicId) body.append("public_id", sig.publicId);
  if (sig.overwrite !== undefined) body.append("overwrite", String(sig.overwrite));
  if (sig.invalidate !== undefined) body.append("invalidate", String(sig.invalidate));
  const res = await fetch(`https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`, { method: "POST", body });
  const json = (await res.json().catch(() => null)) as { secure_url?: string; error?: { message?: string } } | null;
  if (!res.ok || !json?.secure_url) {
    throw new Error(json?.error?.message || "Photo upload failed");
  }
  return json.secure_url;
}

export const uploadApi = {
  getProofSignature: async (): Promise<{ data: ProofSignature }> => {
    return apiClient.get("/uploads/proof-signature");
  },

  uploadProofPhoto: async (file: File, sig: ProofSignature): Promise<string> => {
    return sendToCloudinary(await shrink(file), file.name.replace(/\.\w+$/, "") + ".jpg", sig);
  },

  getAvatarSignature: async (): Promise<{ data: ProofSignature }> => {
    return apiClient.get("/uploads/avatar-signature");
  },

  uploadAvatar: async (file: File, sig: ProofSignature): Promise<string> => {
    return sendToCloudinary(await squareCrop(file), "avatar.jpg", sig);
  },
};
