import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { DemoRoleBar } from "@/components/DemoRoleBar";
import { SiteHeader } from "@/components/SiteHeader";
import { CopilotDrawer } from "@/components/copilot/CopilotDrawer";
import { getRole } from "@/lib/role";
import { radarItems } from "@/lib/radar";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Big Pivot / Sedart Trades Marketplace",
  description: "Detroit's pre-vetted municipal & commercial contractor marketplace.",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const role = await getRole();
  const theme = (await cookies()).get("bp_theme")?.value === "dark" ? "dark" : "light";
  const radarCount = role === "SUPER_ADMIN" ? (await radarItems()).filter((i) => i.severity !== "info").length : 0;
  return (
    <html lang="en" className={theme === "dark" ? "dark" : ""}>
      <body className={`${geistSans.variable} ${geistMono.variable} min-h-screen font-sans antialiased`}>
        <DemoRoleBar role={role} />
        <SiteHeader role={role} theme={theme} />
        <main>{children}</main>
        <footer className="mt-20 border-t border-slate-200 bg-card">
          <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-8 text-sm text-slate-500 sm:flex-row sm:justify-between">
            <p>© 2026 Big Pivot / Sedart Trades Marketplace · Detroit, Michigan</p>
            <p>Demo environment — sample data only. EINs, W-9s and bank details are never shown publicly.</p>
          </div>
        </footer>
        {role === "SUPER_ADMIN" && <CopilotDrawer radarCount={radarCount} />}
      </body>
    </html>
  );
}
