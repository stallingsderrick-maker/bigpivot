import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { DemoRoleBar } from "@/components/DemoRoleBar";
import { DemoBanner } from "@/components/DemoBanner";
import { SiteHeader } from "@/components/SiteHeader";
import { Suspense } from "react";
import { ArchitectLoader } from "@/components/architect/ArchitectLoader";
import { CommentsButton } from "@/components/comments/CommentsButton";
import { VisitorFeedback } from "@/components/feedback/VisitorFeedback";
import { getSiteFeatures } from "@/lib/sitefeatures";
import { EasyModeProvider, EasyPrompt } from "@/components/easy/EasyMode";
import Link from "next/link";
import { isFormat, isScheme, schemeCss } from "@/lib/looks";
import { getStatus } from "@/lib/status";
import { prisma } from "@/lib/prisma";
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
  const jar = await cookies();
  const theme = jar.get("bp_theme")?.value === "dark" ? "dark" : "light";
  // Look & feel: the viewer's own pick (cookie) or the site default Derrick chose
  const siteLook = (await getStatus<{ scheme: string; format: string }>("site.look").catch(() => null))?.value;
  const siteScheme = isScheme(siteLook?.scheme) ? siteLook.scheme : "civic";
  const siteFormat = isFormat(siteLook?.format) ? siteLook.format : "compact"; // tighter by default; change in Admin → Settings
  const cScheme = jar.get("bp_scheme")?.value;
  const cFormat = jar.get("bp_format")?.value;
  const scheme = isScheme(cScheme) ? cScheme : siteScheme;
  const format = isFormat(cFormat) ? cFormat : siteFormat;
  const easyCookie = jar.get("bp_easy")?.value;
  const features = await getSiteFeatures();
  // The marine app (/marine) has its own layout and look.
  if ((await headers()).get("x-bp-path")?.startsWith("/marine")) {
    return (
      <html lang="en" data-scheme="riverfront" data-format="compact">
        <head><style>{schemeCss}</style></head>
        <body className={`${geistSans.variable} ${geistMono.variable} min-h-screen font-sans antialiased`}>
          <EasyModeProvider initial={easyCookie === "on"}>{children}</EasyModeProvider>
          {role === "SUPER_ADMIN" && <Suspense fallback={null}><ArchitectLoader badge={0} /></Suspense>}
        </body>
      </html>
    );
  }
  // Architect badge (Derrick only): radar alerts, workflow bottlenecks and confirmations waiting
  const badge = role === "SUPER_ADMIN"
    ? (await radarItems()).filter((i) => i.severity !== "info" || i.category === "Workflow").length + (await prisma.changeRequest.count({ where: { status: "PROPOSED" } }))
    : 0;
  return (
    <html lang="en" className={theme === "dark" ? "dark" : ""} data-scheme={scheme} data-format={format}>
      <head><style>{schemeCss}</style></head>
      <body className={`${geistSans.variable} ${geistMono.variable} min-h-screen font-sans antialiased`}>
        <EasyModeProvider initial={easyCookie === "on"}>
        {features.demoBanner && <DemoBanner />}
        {features.viewBar && <DemoRoleBar role={role} signedInAs={role === "SUPER_ADMIN" ? "Derrick (Admin)" : role === "OPS_DIRECTOR" ? "Regina (Admin)" : undefined} />}
        <SiteHeader role={role} theme={theme} showSignOut={!features.viewBar} />
        <EasyPrompt undecided={!easyCookie} />
        <main>{children}</main>
        {(features.feedback || role === "SUPER_ADMIN") && <VisitorFeedback preview={!features.feedback} />}
        <footer className="mt-10 border-t border-slate-200 bg-card">
          <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-8 text-sm text-slate-500 sm:flex-row sm:justify-between">
            <p>© 2026 Big Pivot / Sedart Trades Marketplace · Detroit, Michigan · <Link href="/sitemap" className="underline">Site map</Link> · <Link href="/how-it-works" className="underline">How it works</Link></p>
            <p>Demo environment — sample data only. EINs, W-9s and bank details are never shown publicly.</p>
          </div>
        </footer>
        {(role === "SUPER_ADMIN" || role === "OPS_DIRECTOR") && <CommentsButton canMakeRequests={role === "SUPER_ADMIN"} />}
        {role === "SUPER_ADMIN" && <Suspense fallback={null}><ArchitectLoader badge={badge} /></Suspense>}
        </EasyModeProvider>
      </body>
    </html>
  );
}
