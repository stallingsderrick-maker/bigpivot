"use client";

import type { ModuleKey } from "@/lib/rollouts";
import { CopilotChat } from "./CopilotChat";
import { CompetitorModule, GrantsModule, RadarModule, WatchdogModule } from "./InsightModules";
import { PulsesModule } from "./PulsesModule";
import { DisputesModule, EscrowModule, ReferencesModule } from "./DeskModules";
import { AuditModule, PricingModule } from "./AdminModules";
import { RevenueModule } from "./RevenueModule";
import { FeedbackModule } from "./FeedbackModule";

export function ModuleView({ k, compact }: { k: ModuleKey; compact?: boolean }) {
  switch (k) {
    case "copilot": return <CopilotChat compact={compact} />;
    case "revenue": return <RevenueModule />;
    case "radar": return <RadarModule />;
    case "competitor": return <CompetitorModule />;
    case "grants": return <GrantsModule />;
    case "pulses": return <PulsesModule />;
    case "disputes": return <DisputesModule />;
    case "references": return <ReferencesModule />;
    case "escrow": return <EscrowModule />;
    case "audit": return <AuditModule />;
    case "pricing": return <PricingModule />;
    case "watchdog": return <WatchdogModule />;
    case "feedback": return <FeedbackModule />;
  }
}
