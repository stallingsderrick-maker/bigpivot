import { Checkout } from "./Checkout";
import { getFeeSettings } from "@/lib/settings";

export const metadata = { title: "Escrow Checkout · Big Pivot" };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const amount = Number(sp.amount) || 104500;
  return <Checkout initialAmount={amount} title={sp.title ?? "DHC Hybrid Site ADA Door & Security Upgrade"} fees={await getFeeSettings()} />;
}
