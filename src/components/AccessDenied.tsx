import Link from "next/link";
import { KeyRound } from "lucide-react";

export function AccessDenied({ href }: { who?: string; href: string }) {
  return (
    <div className="mx-auto max-w-lg px-4 py-24 text-center">
      <KeyRound className="mx-auto h-12 w-12 text-gold" />
      <h1 className="mt-3 text-2xl font-bold text-navy">Please sign in</h1>
      <p className="mt-2 text-slate-600">This page is for signed-in team members.</p>
      <Link href={href} className="btn-primary mt-6">Sign in</Link>
    </div>
  );
}
