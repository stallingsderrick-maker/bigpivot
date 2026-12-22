import { readFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { getMarineFeatures } from "@/lib/marine/features";
import { getMarineViewer } from "@/lib/marine/identity";
import { MEDIA_DIR } from "@/lib/marine/media";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [f, v] = await Promise.all([getMarineFeatures(), getMarineViewer()]);
  if (!f.public && !v.admin) return new Response("Not found", { status: 404 });
  const m = await prisma.marineMedia.findUnique({ where: { id } });
  if (!m) return new Response("Not found", { status: 404 });
  try {
    const buf = await readFile(path.join(MEDIA_DIR, path.basename(m.path)));
    return new Response(new Uint8Array(buf), { headers: { "Content-Type": m.mime, "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff" } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
