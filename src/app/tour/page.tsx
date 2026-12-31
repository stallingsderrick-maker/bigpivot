import Link from "next/link";
import { ArrowRight, ClipboardCheck, FolderOpen, LayoutDashboard, GraduationCap } from "lucide-react";
import { Explainer } from "@/components/easy/EasyMode";
import { TourDashboardButton } from "@/components/tour/TourGo";

export const metadata = { title: "Big Pivot — Contractor Tour", robots: { index: false } };

// One-link guided tour for a first look (shared as /regina): just the contractor side, four stops.
export default function TourPage() {
  const stops = [
    { icon: ClipboardCheck, title: "Sign up as a contractor", text: "The real sign-up, one question per screen. Sample answers are filled in — just press Next.", cta: <Link href="/join" className="btn-primary">Start the sign-up <ArrowRight className="h-4 w-4" /></Link> },
    { icon: FolderOpen, title: "See what we keep on file", text: "Everything Big Pivot saves about the contractor, and the 7 checks they must pass before they can be listed.", cta: <Link href="/tour/file" className="btn-secondary">See the file</Link> },
    { icon: LayoutDashboard, title: "The contractor's dashboard", text: "What the contractor sees after signing up: matched jobs, quotes, payments, alerts and membership.", cta: <TourDashboardButton /> },
    { icon: GraduationCap, title: "Workshop & getting help", text: "The Big Pivot Workshop sign-up, and the team that gets contractors bid-ready if they're missing paperwork.", cta: <Link href="/workshop" className="btn-secondary">See the workshop</Link> },
  ];
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-3xl font-extrabold text-navy">Welcome to Big Pivot 👋</h1>
      <p className="mt-1 text-slate-600">A quick look at the contractor side, in four stops. Use the bar at the top to jump around.</p>
      <Explainer title="What is this?" className="mt-4">This is a guided tour using sample information. Nothing here is a real business, and nothing you enter is sent anywhere.</Explainer>
      <ol className="mt-6 space-y-3">
        {stops.map((s, i) => (
          <li key={s.title} className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-card p-5 sm:flex-row sm:items-center">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-navy text-lg font-extrabold text-gold-bright">{i + 1}</span>
            <div className="flex-1">
              <div className="flex items-center gap-2 font-bold text-navy"><s.icon className="h-4 w-4 text-brand" />{s.title}</div>
              <p className="text-sm text-slate-600">{s.text}</p>
            </div>
            <div className="shrink-0">{s.cta}</div>
          </li>
        ))}
      </ol>
    </div>
  );
}
