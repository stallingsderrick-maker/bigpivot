"use client";

import { useModule, Loading } from "./useModule";

type Data = {
  total: number;
  pages: { page: string; total: number; yes: number; partial: number; no: number; foundPct: number; ease: number | null; useful: number | null }[];
  recent: { id: string; page: string; found: string; lookingFor: string; comment: string; createdAt: string }[];
};
const FOUND: Record<string, string> = { YES: "Found it", PARTIAL: "Partly", NO: "Didn't find it" };

export function FeedbackModule() {
  const { data } = useModule<Data>("feedback");
  if (!data) return <Loading />;
  if (!data.total) return <p className="text-sm text-slate-500">No visitor feedback yet. Answers from the &ldquo;Was this page helpful?&rdquo; box show up here.</p>;
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600"><b>{data.total}</b> responses. Pages where people struggle most are at the top.</p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs text-slate-500"><th className="py-1">Page</th><th>Responses</th><th>Found what they needed</th><th>Ease (1–5)</th><th>Useful (1–5)</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {data.pages.map((p) => (
              <tr key={p.page}>
                <td className="py-1.5 font-mono text-xs text-navy">{p.page}</td>
                <td>{p.total}</td>
                <td><span className={p.foundPct >= 70 ? "font-semibold text-emerald-700" : p.foundPct >= 40 ? "font-semibold text-amber-700" : "font-semibold text-red-700"}>{p.foundPct}%</span> <span className="text-xs text-slate-400">({p.yes}/{p.partial}/{p.no})</span></td>
                <td>{p.ease ?? "—"}</td>
                <td>{p.useful ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div>
        <div className="label">Recent comments</div>
        <ul className="max-h-80 divide-y divide-slate-200 overflow-y-auto text-sm">
          {data.recent.map((r) => (
            <li key={r.id} className="py-2">
              <span className="font-mono text-xs text-navy">{r.page}</span> <span className="badge-blue ml-1">{FOUND[r.found] ?? r.found}</span>
              {r.lookingFor && <div className="text-xs text-slate-500">Looking for: {r.lookingFor}</div>}
              {r.comment && <div className="text-slate-700">&ldquo;{r.comment}&rdquo;</div>}
              <div className="text-xs text-slate-400">{new Date(r.createdAt).toLocaleString()}</div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
