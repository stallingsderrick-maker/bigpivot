"use client";

import { useState } from "react";
import { Moon, Sun } from "lucide-react";
import { setTheme } from "@/app/actions";

export function ThemeToggle({ initial }: { initial: "light" | "dark" }) {
  const [theme, set] = useState(initial);
  return (
    <button
      aria-label={theme === "dark" ? "Switch to daylight mode" : "Switch to dark mode"}
      title={theme === "dark" ? "Daylight mode" : "Dark mode"}
      onClick={() => {
        const next = theme === "dark" ? "light" : "dark";
        set(next);
        document.documentElement.classList.toggle("dark", next === "dark");
        void setTheme(next);
      }}
      className="rounded-lg p-2 text-slate-600 hover:bg-card"
    >
      {theme === "dark" ? <Sun className="h-5 w-5 text-gold-bright" /> : <Moon className="h-5 w-5" />}
    </button>
  );
}
