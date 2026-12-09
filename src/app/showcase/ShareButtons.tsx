"use client";

import { Download, Share2 } from "lucide-react";

export function ShareButtons({ id, slug, title }: { id: string; slug?: string; title: string }) {
  const url = () => `${window.location.origin}/showcase/${slug ?? id}`;
  const open = (href: string) => window.open(href, "_blank", "noopener,noreferrer,width=640,height=640");
  return (
    <div className="flex flex-wrap gap-1.5">
      <button onClick={() => open(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url())}`)} className="btn-secondary px-2.5 py-1 text-xs"><Share2 className="h-3.5 w-3.5" /> LinkedIn</button>
      <button onClick={() => open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url())}`)} className="btn-secondary px-2.5 py-1 text-xs"><Share2 className="h-3.5 w-3.5" /> Facebook</button>
      <a href={`/api/spotlight/${id}/image`} download={`${title.replace(/[^a-z0-9]+/gi, "-")}.png`} className="btn-gold px-2.5 py-1 text-xs"><Download className="h-3.5 w-3.5" /> Instagram graphic</a>
    </div>
  );
}
