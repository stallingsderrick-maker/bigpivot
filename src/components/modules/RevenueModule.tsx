"use client";

import { RevenueClient } from "@/app/admin/revenue/RevenueClient";
import { useModule, Loading } from "./useModule";

export function RevenueModule() {
  const { data } = useModule<{ snap: Parameters<typeof RevenueClient>[0]["snap"]; defaults: Record<string, number> }>("revenue");
  if (!data) return <Loading />;
  return <RevenueClient snap={data.snap} defaults={data.defaults} embedded />;
}
