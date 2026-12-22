import { marineAccess } from "@/lib/marine/access";
import { SYMPTOMS, boatTypeLabel } from "@/lib/marine/data";
import { BookForm } from "./BookForm";

export default async function Book({ searchParams }: { searchParams: Promise<{ symptom?: string; yes?: string }> }) {
  const { f, v } = await marineAccess();
  const sp = await searchParams;
  const boat = v.boater?.boats[0];
  const favCount = (JSON.parse(v.boater?.favoritesJson ?? "[]") as string[]).length;
  if (v.as === "PRO") return <p className="text-slate-600">Switch to the <b>Boater</b> view (top right) to book a diagnostic.</p>;
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="text-2xl font-extrabold text-navy">Book a diagnostic</h1>
      <p className="text-slate-600">A mechanic comes to look and posts what&apos;s wrong with photos and a price. You decide from there. The diagnostic fee is held until they post findings.</p>
      {boat && <p className="mt-2 rounded-lg bg-card p-2 text-sm text-slate-700">For <b>{boat.name}</b> — {boat.make}, {boatTypeLabel(boat.type)}, {boat.engine} {boat.year ?? ""}</p>}
      <BookForm symptoms={SYMPTOMS.map((s) => ({ key: s.key, label: s.label }))} initial={sp.symptom ?? ""} yes={(sp.yes ?? "").split(",").filter(Boolean)} location={boat?.keptAt ?? ""} favorites={f.favorites && favCount > 0 ? favCount : 0} />
    </div>
  );
}
