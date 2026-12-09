import { LoginForm } from "./LoginForm";
import { usingDefaultCredentials } from "@/lib/session";
import { reginaEnabled } from "@/lib/access";

export const metadata = { title: "Sign in · Big Pivot", robots: { index: false, follow: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ as?: string }> }) {
  const { as } = await searchParams;
  const regina = await reginaEnabled();
  // Regina's account is only sent to the browser once her access is switched on
  const accounts = [{ k: "SUPER_ADMIN" as const, n: "Derrick", t: "Admin" }, ...(regina ? [{ k: "OPS_DIRECTOR" as const, n: "Regina", t: "Admin" }] : [])];
  return <LoginForm initial={regina && as === "OPS_DIRECTOR" ? "OPS_DIRECTOR" : "SUPER_ADMIN"} demoHint={usingDefaultCredentials()} accounts={accounts} />;
}
