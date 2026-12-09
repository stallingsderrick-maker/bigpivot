// Shown on every page unless DEMO_MODE=false (set it to false only for a real launch).
export function DemoBanner() {
  if (process.env.DEMO_MODE === "false") return null;
  return (
    <div className="bg-gold-bright px-4 py-1.5 text-center text-xs font-semibold text-slate-900">
      DEMO — all contractors, bids, jobs and payments are sample data. Not affiliated with or endorsed by the City of Detroit, DHC or any organization named.
    </div>
  );
}
