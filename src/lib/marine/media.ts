import path from "node:path";

// Media lives on the persistent disk when DATA_DIR is set (Render), otherwise in ./.media locally.
export const MEDIA_DIR = process.env.DATA_DIR ? path.join(process.env.DATA_DIR, "media") : path.join(process.cwd(), ".media");
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
export const VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm"];
export const MAX_IMAGE = 8 * 1024 * 1024;
export const MAX_VIDEO = 40 * 1024 * 1024;
