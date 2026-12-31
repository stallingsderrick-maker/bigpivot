"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { ArrowRight } from "lucide-react";
import { tourStep } from "@/app/actions";

// Opens the contractor dashboard as the contractor (sets the demo role first).
export function TourDashboardButton({ label = "Open the dashboard" }: { label?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button disabled={pending} onClick={() => start(async () => { await tourStep("dashboard"); router.push("/contractor?welcome=1"); })} className="btn-primary">
      {pending ? "Opening…" : label} <ArrowRight className="h-4 w-4" />
    </button>
  );
}
