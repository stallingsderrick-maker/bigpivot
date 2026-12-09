import { ImageResponse } from "next/og";
import { prisma } from "@/lib/prisma";
import { parseJson } from "@/lib/public";

// 1080×1080 promo graphic for Instagram / LinkedIn / Facebook posts.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sp = await prisma.spotlight.findUnique({ where: { id }, include: { contractor: { select: { legalName: true, dbaName: true, badgesJson: true, primaryTrade: true } } } });
  if (!sp || !sp.published) return new Response("Not found", { status: 404 });
  const badges = parseJson<string[]>(sp.contractor.badgesJson, []).slice(0, 3);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#1E3A8A", color: "white", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", padding: "40px 48px 20px", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", fontSize: 30, fontWeight: 800, color: "#F59E0B" }}>DETROIT PROJECT SPOTLIGHT</div>
          <div style={{ display: "flex", fontSize: 26, fontWeight: 700 }}>Big Pivot</div>
        </div>
        <div style={{ display: "flex", gap: 16, padding: "0 48px" }}>
          {[{ src: sp.beforeImage, l: "BEFORE" }, { src: sp.afterImage, l: "AFTER" }].map((x) => (
            <div key={x.l} style={{ display: "flex", flexDirection: "column", width: 484 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={x.src} width={484} height={420} style={{ objectFit: "cover", borderRadius: 18 }} alt={x.l} />
              <div style={{ display: "flex", marginTop: 8, fontSize: 22, fontWeight: 700, color: "#BFDBFE" }}>{x.l}</div>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", flexDirection: "column", padding: "18px 48px", flex: 1 }}>
          <div style={{ display: "flex", fontSize: 44, fontWeight: 800, lineHeight: 1.1 }}>{sp.title}</div>
          <div style={{ display: "flex", fontSize: 26, marginTop: 10, color: "#BFDBFE" }}>{sp.contractor.dbaName ?? sp.contractor.legalName} · {sp.neighborhood}, Detroit {sp.zipCode}</div>
          <div style={{ display: "flex", fontSize: 26, marginTop: 10, color: "#FDE68A" }}>{`${sp.rating}-star review: "${sp.review.slice(0, 90)}"`}</div>
          <div style={{ display: "flex", gap: 10, marginTop: "auto" }}>
            {["No Jack Legs Verified", ...badges].map((b) => (
              <div key={b} style={{ display: "flex", background: "#F59E0B", color: "#0F172A", fontSize: 20, fontWeight: 800, padding: "6px 14px", borderRadius: 999 }}>{b}</div>
            ))}
          </div>
        </div>
      </div>
    ),
    { width: 1080, height: 1080 },
  );
}
