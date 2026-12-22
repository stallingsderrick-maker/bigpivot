import Link from "next/link";
import { notFound } from "next/navigation";
import { Lock } from "lucide-react";
import { marineAccess } from "@/lib/marine/access";
import { prisma } from "@/lib/prisma";
import { PreviewNote } from "../../ui";
import { JoinButton, PostForm } from "../Forms";
import { Posts } from "../Posts";

export default async function Group({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { f, v, featureOff } = await marineAccess("groups");
  const g = await prisma.marineGroup.findUnique({ where: { id } });
  if (!g) notFound();
  const me = v.as === "PRO" ? v.pro?.name : v.boater?.name;
  const members = JSON.parse(g.members) as { name: string; phone?: string }[];
  const member = members.some((m) => m.name === me);
  const canSee = g.privacy === "PUBLIC" || member || v.admin;
  const [posts, events] = canSee ? await Promise.all([
    prisma.marinePost.findMany({ where: { groupId: g.id }, orderBy: { createdAt: "desc" }, take: 50 }),
    prisma.marineEvent.findMany({ where: { groupId: g.id, startsAt: { gt: new Date() } }, orderBy: { startsAt: "asc" } }),
  ]) : [[], []];
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
      <div className="space-y-3">
        <PreviewNote show={featureOff} what="Groups" />
        <Link href="/marine/community" className="text-sm text-brand hover:underline">← Community</Link>
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-navy">{g.privacy === "PRIVATE" && <Lock className="h-5 w-5" />}{g.name}</h1>
        <p className="text-slate-600">{g.description}</p>
        {!member && <JoinButton groupId={g.id} privateGroup={g.privacy === "PRIVATE"} />}
        {canSee ? <>
          {(member || v.admin) && <PostForm mediaOn={f.media || v.admin} groupId={g.id} marina={g.marina} canText={f.groupTexts || v.admin} memberCount={members.length - 1}
            kinds={[{ k: "CHAT", l: "Message" }, { k: "TRIP", l: "Who's going? (trip)" }, { k: "QUESTION", l: "Question" }, ...(f.dockNeighbors || v.admin ? [{ k: "HELP", l: "Help request" }] : [])]}
            scopes={[{ k: "GROUP", l: "Just this group" }, ...(g.marina ? [{ k: "MARINA", l: "Whole marina" }] : []), { k: "PUBLIC", l: "All nearby boaters" }]} />}
          {!f.groupTexts && v.admin && <p className="text-[11px] text-amber-700">Preview: group texts are switched off for the public.</p>}
          <Posts posts={posts} />
        </> : <p className="rounded-xl bg-card p-4 text-sm text-slate-600">This is a private group. Ask to join to see posts.</p>}
      </div>
      <aside className="space-y-4">
        {(f.events || v.admin) && canSee && (
          <section className="rounded-2xl border border-slate-200 p-4">
            <h2 className="font-bold text-navy">Group outings</h2>
            <ul className="mt-2 space-y-1 text-sm">{events.length ? events.map((e) => <li key={e.id}><Link href={`/marine/events#${e.id}`} className="hover:text-brand"><b>{e.startsAt.toLocaleDateString([], { month: "short", day: "numeric" })}</b> · {e.title}</Link></li>) : <li className="text-slate-500">Nothing planned yet.</li>}</ul>
            <Link href={`/marine/events?group=${g.id}`} className="mt-2 inline-block text-sm font-semibold text-brand">Plan an outing →</Link>
          </section>
        )}
        <section className="rounded-2xl border border-slate-200 p-4">
          <h2 className="font-bold text-navy">{members.length} members</h2>
          <ul className="mt-2 text-sm text-slate-700">{members.slice(0, 20).map((m) => <li key={m.name}>{m.name}{m.name === g.owner && <span className="text-xs text-slate-500"> · admin</span>}</li>)}</ul>
          <p className="mt-2 text-[11px] text-slate-500">Phone numbers are never shown. Group texts go out through the app.</p>
        </section>
      </aside>
    </div>
  );
}
