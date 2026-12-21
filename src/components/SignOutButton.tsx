"use client";

import { useTransition } from "react";
import { LogOut } from "lucide-react";
import { logout } from "@/app/actions";

export function SignOutButton() {
  const [pending, start] = useTransition();
  return (
    <button onClick={() => start(() => logout())} disabled={pending} title="Sign out" aria-label="Sign out"
      className="ml-1 flex items-center gap-1 whitespace-nowrap rounded-lg px-2 py-2 text-sm text-slate-600 hover:bg-card">
      <LogOut className="h-4 w-4" /><span className="hidden 2xl:inline">Sign out</span>
    </button>
  );
}
