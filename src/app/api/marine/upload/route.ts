import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { getMarineFeatures } from "@/lib/marine/features";
import { getMarineViewer } from "@/lib/marine/identity";
import { IMAGE_TYPES, MAX_IMAGE, MAX_VIDEO, MEDIA_DIR, VIDEO_TYPES } from "@/lib/marine/media";

// Photo / video upload for marine posts, events and trips.
export async function POST(req: Request) {
  const [f, v] = await Promise.all([getMarineFeatures(), getMarineViewer()]);
  if ((!f.public || !f.media) && !v.admin) return Response.json({ error: "Photo posts aren't turned on yet." }, { status: 403 });
  const author = v.as === "PRO" ? v.pro?.name : v.boater?.name;
  if (!author) return Response.json({ error: "Sign in first." }, { status: 401 });
  const form = await req.formData();
  const file = form.get("file");
  const targetType = String(form.get("targetType") ?? "");
  const targetId = String(form.get("targetId") ?? "");
  if (!(file instanceof File) || !["POST", "EVENT", "TRIP"].includes(targetType) || !targetId) return Response.json({ error: "Bad upload." }, { status: 400 });
  const isImg = IMAGE_TYPES.includes(file.type), isVid = VIDEO_TYPES.includes(file.type);
  if (!isImg && !isVid) return Response.json({ error: "Use a JPG, PNG, WebP, GIF, MP4, MOV or WebM file." }, { status: 400 });
  if (file.size > (isImg ? MAX_IMAGE : MAX_VIDEO)) return Response.json({ error: isImg ? "Photos can be up to 8 MB." : "Videos can be up to 40 MB." }, { status: 400 });
  const exists = targetType === "POST" ? await prisma.marinePost.findUnique({ where: { id: targetId } }) : targetType === "EVENT" ? await prisma.marineEvent.findUnique({ where: { id: targetId } }) : await prisma.marineTrip.findUnique({ where: { id: targetId } });
  if (!exists) return Response.json({ error: "Not found." }, { status: 404 });
  await mkdir(MEDIA_DIR, { recursive: true });
  const name = `${randomBytes(12).toString("hex")}${path.extname(file.name).toLowerCase().replace(/[^.a-z0-9]/g, "").slice(0, 6)}`;
  await writeFile(path.join(MEDIA_DIR, name), Buffer.from(await file.arrayBuffer()));
  const m = await prisma.marineMedia.create({ data: { targetType, targetId, author, mime: file.type, size: file.size, path: name, caption: String(form.get("caption") ?? "").slice(0, 200) } });
  return Response.json({ ok: true, id: m.id });
}
