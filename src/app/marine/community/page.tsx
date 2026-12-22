import Link from "next/link";
import { Lock, Users } from "lucide-react";
import { marineAccess } from "@/lib/marine/access";
import { prisma } from "@/lib/prisma";
import { PreviewNote } from "../ui";
import { NewGroupForm, PostForm } from "./Forms";
import { Posts } from "./Posts";
import { Explainer } from "@/components/easy/EasyMode";
import { notFound } from "next/navigation";

export default async function Community() {
  const { f, v } = await marineAccess();
  if (!f.groups && !f.dockNeighbors && !v.admin) notFound();
  const [groups, posts, marinas] = await Promise.all([
    prisma.marineGroup.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.marinePost.findMany({ where: { scope: { in: ["PUBLIC", "MARINA"] } }, orderBy: { createdAt: "desc" }, take: 30 }),
    prisma.marinePlace.findMany({ where: { kind: "MARINA" }, select: { name: true } }),
  ]);
  const kinds = [...(f.dockNeighbors || v.admin ? [{ k: "HELP", l: "Help request" }] : []), { k: "QUESTION", l: "Question" }, { k: "FORSALE", l: "For sale / wanted" }];
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
      <div className="space-y-3">
        <PreviewNote show={!f.dockNeighbors} what="Dock Neighbors help" />
        <h1 className="text-2xl font-extrabold text-navy">Ask the dock</h1>
        <Explainer title="How this works">Post a question or ask for help. Help requests go to boaters at the same marina. Phone numbers stay private. If neighbors can&apos;t fix it, book a mechanic in one tap.</Explainer>
        <PostForm mediaOn={f.media || v.admin} marina={marinas[0]?.name} kinds={kinds} scopes={[{ k: "MARINA", l: `My marina (${marinas[0]?.name ?? "nearby"})` }, { k: "PUBLIC", l: "All nearby boaters" }]} />
        <Posts posts={posts} />
      </div>
      <aside className="space-y-3">
        <PreviewNote show={!f.groups} what="Groups" />
        <h2 className="flex items-center gap-2 font-bold text-navy"><Users className="h-5 w-5 text-brand" /> Groups</h2>
        <ul className="space-y-2">
          {groups.map((g) => (
            <li key={g.id}><Link href={`/marine/community/${g.id}`} className="block rounded-xl border border-slate-200 p-3 hover:border-brand">
              <b className="flex items-center gap-1 text-slate-900">{g.privacy === "PRIVATE" && <Lock className="h-3.5 w-3.5 text-slate-500" />}{g.name}</b>
              <span className="block text-xs text-slate-500">{g.marina ? "Marina page · " : ""}{(JSON.parse(g.members) as unknown[]).length} members</span>
            </Link></li>
          ))}
        </ul>
        {(f.groups || v.admin) && <NewGroupForm />}
      </aside>
    </div>
  );
}
