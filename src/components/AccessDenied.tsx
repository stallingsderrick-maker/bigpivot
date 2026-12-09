import Link from "next/link";
import { Lock } from "lucide-react";

export function AccessDenied({ who, href }: { who: string; href: string }) {
  return (
    <div className="mx-auto max-w-lg px-4 py-24 text-center">
      <Lock className="mx-auto h-12 w-12 text-gold" />
      <h1 className="mt-3 text-2xl font-bold text-navy">{who} only</h1>
      <p className="mt-2 text-slate-600">Sign in with the right account to open this page.</p>
      <Link href={href} className="btn-primary mt-6">Sign in</Link>
    </div>
  );
}
