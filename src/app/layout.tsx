import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { DemoRoleBar } from "@/components/DemoRoleBar";
import { SiteHeader } from "@/components/SiteHeader";
import { getRole } from "@/lib/role";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Big Pivot / Sedart Trades Marketplace",
  description: "Detroit's pre-vetted municipal & commercial contractor marketplace.",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const role = await getRole();
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} min-h-screen font-sans antialiased`}>
        <DemoRoleBar role={role} />
        <SiteHeader role={role} />
        <main>{children}</main>
        <footer className="mt-20 border-t border-slate-200 bg-card">
          <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-8 text-sm text-slate-500 sm:flex-row sm:justify-between">
            <p>© 2026 Big Pivot / Sedart Trades Marketplace · Detroit, Michigan</p>
            <p>Demo environment — sample data only. EINs, W-9s and bank details are never shown publicly.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
