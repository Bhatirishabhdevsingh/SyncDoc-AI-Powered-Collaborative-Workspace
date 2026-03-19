import path from "node:path";
import { randomUUID } from "node:crypto";
import { cloudinary } from "./cloudinary";
import { env } from "../env";
import { getSupabaseAdmin } from "./supabase";

type UploadedAsset = {
  url: string;
  provider: "supabase" | "cloudinary";
};

function sanitizeFileName(fileName: string) {
  const extension = path.extname(fileName).toLowerCase();
  const baseName = path.basename(fileName, extension);
  const safeBaseName =
    baseName
      .normalize("NFKD")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .toLowerCase() || "file";

  return `${safeBaseName}${extension}`;
}

async function uploadToSupabase(file: Express.Multer.File): Promise<UploadedAsset> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    throw new Error("Supabase Storage is not configured");
  }

  const filePath = `chat/${new Date().toISOString().slice(0, 10)}/${randomUUID()}-${sanitizeFileName(
    file.originalname
  )}`;

  const { error } = await supabase.storage
    .from(env.SUPABASE_STORAGE_BUCKET)
    .upload(filePath, file.buffer, {
      cacheControl: "3600",
      contentType: file.mimetype,
      upsert: false
    });

  if (error) {
    throw error;
  }

  const { data } = supabase.storage
    .from(env.SUPABASE_STORAGE_BUCKET)
    .getPublicUrl(filePath);

  return {
    url: data.publicUrl,
    provider: "supabase"
  };
}

async function uploadToCloudinary(
  file: Express.Multer.File
): Promise<UploadedAsset> {
  if (!env.CLOUDINARY_CLOUD_NAME) {
    throw new Error("Cloudinary is not configured");
  }

  const uploadResult = await new Promise<{ secure_url: string }>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "syncdoc",
        resource_type: file.mimetype === "application/pdf" ? "raw" : "image"
      },
      (error, result) => {
        if (error || !result) {
          reject(error ?? new Error("Upload failed"));
          return;
        }

        resolve(result as { secure_url: string });
      }
    );

    stream.end(file.buffer);
  });

  return {
    url: uploadResult.secure_url,
    provider: "cloudinary"
  };
}

export function getStorageProviderLabel() {
  if (getSupabaseAdmin()) {
    return "Supabase Storage";
  }

  if (env.CLOUDINARY_CLOUD_NAME) {
    return "Cloudinary";
  }

  return null;
}

export async function uploadChatAsset(
  file: Express.Multer.File
): Promise<UploadedAsset> {
  if (getSupabaseAdmin()) {
    return uploadToSupabase(file);
  }

  if (env.CLOUDINARY_CLOUD_NAME) {
    return uploadToCloudinary(file);
  }

  throw new Error(
    "Supabase Storage or Cloudinary is not configured"
  );
}
