import { marineAccess } from "@/lib/marine/access";
import { prisma } from "@/lib/prisma";
import { PRO_LEVELS, boatTypeLabel, isFunPro, money } from "@/lib/marine/data";
import Link from "next/link";
import { BookService } from "./BookService";
import { Checklist, LevelBadge, Stats } from "../ui";
import { FavButton } from "./FavButton";
import { Explainer } from "@/components/easy/EasyMode";

export default async function Pros({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { f, v } = await marineAccess();
  const { type } = await searchParams;
  const funOn = f.funServices || v.admin;
  const fun = funOn && type === "fun";
  const pros = (await prisma.marinePro.findMany({ orderBy: [{ insured: "desc" }, { rating: "desc" }] })).filter((p) => isFunPro(p.tradesJson) === fun);
  const favs = JSON.parse(v.boater?.favoritesJson ?? "[]") as string[];
  return (
    <div>
      <h1 className="text-2xl font-extrabold text-navy">{fun ? "Event & fun services" : "Mechanics & marine pros"}</h1>
      <p className="text-slate-600">{fun ? "Party setup, photos and video, DJs, catering and captains for hire." : "Every pro shows exactly what they've proven. You choose."}</p>
      {funOn && <nav className="mt-2 flex gap-1.5">{[["", "Repairs & services"], ["fun", "Event & fun"]].map(([k, l]) => <Link key={k} href={k ? "/marine/pros?type=fun" : "/marine/pros"} className={`rounded-full px-3 py-1 text-sm ${(k === "fun") === fun ? "bg-navy text-white" : "bg-card text-slate-700 hover:bg-blue-50"}`}>{l}</Link>)}{!f.funServices && <span className="self-center text-[11px] text-amber-700">Event & fun is a preview — off for the public</span>}</nav>}
      <Explainer title="What do the levels mean?">{PRO_LEVELS.map((l) => `${l.label}: ${l.need}${l.cap ? ` (jobs up to ${money(l.cap)})` : ""}`).join(" · ")}</Explainer>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {pros.map((p) => (
          <div key={p.id} className="rounded-2xl border border-slate-200 p-4">
            <div className="flex items-start justify-between gap-2">
              <div><div className="font-bold text-slate-900">{p.name}</div><div className="text-sm text-slate-600">{p.business}</div></div>
              <LevelBadge p={p} />
            </div>
            <Stats p={p} />
            <Checklist p={p} />
            <p className="mt-2 text-sm text-slate-700">{p.bio}</p>
            <p className="mt-1 text-xs text-slate-500">{(JSON.parse(p.tradesJson) as string[]).join(", ")} · {(JSON.parse(p.boatTypesJson) as string[]).map(boatTypeLabel).join(", ")}</p>
            {v.as === "BOATER" && (f.favorites || v.admin) && !fun && <FavButton id={p.id} on={favs.includes(p.id)} />}
            {v.as === "BOATER" && fun && <BookService proId={p.id} />}
          </div>
        ))}
      </div>
    </div>
  );
}
