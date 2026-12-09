import { LoginForm } from "./LoginForm";
import { usingDefaultCredentials } from "@/lib/session";

export const metadata = { title: "Sign in · Big Pivot" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ as?: string }> }) {
  const { as } = await searchParams;
  return <LoginForm initial={as === "OPS_DIRECTOR" ? "OPS_DIRECTOR" : "SUPER_ADMIN"} demoHint={usingDefaultCredentials()} />;
}
