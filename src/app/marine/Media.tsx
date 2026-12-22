import { prisma } from "@/lib/prisma";

// Photos and videos attached to a post, event or trip.
export async function MediaGallery({ targetType, targetId }: { targetType: string; targetId: string }) {
  const items = await prisma.marineMedia.findMany({ where: { targetType, targetId }, orderBy: { createdAt: "asc" } });
  if (!items.length) return null;
  return (
    <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
      {items.map((m) => (
        <figure key={m.id} className="overflow-hidden rounded-lg bg-slate-100">
          {m.mime.startsWith("video/") ? <video src={`/api/marine/media/${m.id}`} controls preload="metadata" className="aspect-video w-full object-cover" /> : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/marine/media/${m.id}`} alt={m.caption || `Photo by ${m.author}`} className="aspect-square w-full object-cover" loading="lazy" />
          )}
          <figcaption className="px-2 py-1 text-[11px] text-slate-600">{m.caption ? `${m.caption} · ` : ""}{m.author}</figcaption>
        </figure>
      ))}
    </div>
  );
}
