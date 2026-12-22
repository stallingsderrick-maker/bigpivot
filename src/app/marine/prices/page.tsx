import { marineAccess } from "@/lib/marine/access";
import { LABOR_RATES, PRICE_GUIDE, range } from "@/lib/marine/data";
import { PreviewNote } from "../ui";
import { Explainer } from "@/components/easy/EasyMode";

export default async function Prices() {
  const { featureOff } = await marineAccess("priceGuide");
  return (
    <div className="mx-auto max-w-3xl">
      <PreviewNote show={featureOff} what="The price guide" />
      <h1 className="text-2xl font-extrabold text-navy">What boat work typically costs</h1>
      <p className="text-slate-600">Typical Michigan ranges so you know a fair price when you see one. Starting estimates — updated from real jobs over time.</p>
      <Explainer title="Is this a quote?">No. Every boat is different. Your mechanic&apos;s quote shows parts and labor separately, so you can compare it to these ranges.</Explainer>
      <div className="mt-3 flex flex-wrap gap-3 text-sm">{LABOR_RATES.map((l) => <span key={l.label} className="rounded-lg bg-card px-3 py-1.5"><b>{l.label}:</b> {range(l.range)}/hr</span>)}</div>
      <table className="mt-4 w-full text-sm">
        <thead><tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500"><th className="py-2">Job</th><th className="py-2 text-right">Typical range</th></tr></thead>
        <tbody className="divide-y divide-slate-100">{PRICE_GUIDE.map((p) => <tr key={p.job}><td className="py-2 text-slate-800">{p.job}{p.note && <span className="block text-xs text-slate-500">{p.note}</span>}</td><td className="py-2 text-right font-semibold text-navy">{range(p.range)}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
