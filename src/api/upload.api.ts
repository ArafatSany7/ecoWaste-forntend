import { apiClient } from "./client";

export interface ProofSignature {
  cloudName: string;
  apiKey: string;
  folder: string;
  timestamp: number;
  signature: string;
}

const MAX_EDGE = 1600;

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

export const uploadApi = {
  getProofSignature: async (): Promise<{ data: ProofSignature }> => {
    return apiClient.get("/uploads/proof-signature");
  },

  uploadProofPhoto: async (file: File, sig: ProofSignature): Promise<string> => {
    const body = new FormData();
    body.append("file", await shrink(file), file.name.replace(/\.\w+$/, "") + ".jpg");
    body.append("api_key", sig.apiKey);
    body.append("timestamp", String(sig.timestamp));
    body.append("signature", sig.signature);
    body.append("folder", sig.folder);
    const res = await fetch(`https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`, { method: "POST", body });
    const json = (await res.json().catch(() => null)) as { secure_url?: string; error?: { message?: string } } | null;
    if (!res.ok || !json?.secure_url) {
      throw new Error(json?.error?.message || "Photo upload failed");
    }
    return json.secure_url;
  },
};
