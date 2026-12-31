import Link from "next/link";
import { cookies } from "next/headers";
import { LifeBuoy } from "lucide-react";
import { WorkshopForm } from "./WorkshopForm";
import { getDemoContractor } from "@/lib/identity";

export const metadata = { title: "Big Pivot Workshop" };

export default async function Page() {
  const jar = await cookies();
  const tour = jar.get("bp_tour")?.value === "1";
  const c = tour ? jar.get("bp_tour_c")?.value ?? (await getDemoContractor())?.id : undefined;
  return (
    <>
      <WorkshopForm />
      {tour && c && (
        <div className="mx-auto max-w-2xl px-4 pb-10">
          <div className="flex flex-col gap-3 rounded-xl border-2 border-gold-bright bg-amber-50 p-5 sm:flex-row sm:items-center">
            <LifeBuoy className="h-8 w-8 shrink-0 text-gold" />
            <div className="flex-1">
              <div className="font-bold text-navy">Contractors who need help getting ready</div>
              <p className="text-sm text-slate-700">If a contractor is missing paperwork (LLC, insurance, license), our team can do it for them. They get a checklist by email and text with this one-click link.</p>
            </div>
            <Link href={`/checkout/bid-ready?c=${c}`} className="btn-gold shrink-0">See the help offer</Link>
          </div>
        </div>
      )}
    </>
  );
}
