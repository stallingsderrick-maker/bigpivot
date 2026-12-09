import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";

const NAVY = "#1E3A8A";
const GOLD = "#D97706";
const s = StyleSheet.create({
  page: { padding: 32, fontSize: 9, fontFamily: "Helvetica", color: "#0F172A" },
  band: { backgroundColor: NAVY, color: "white", padding: 16, marginBottom: 14 },
  h1: { fontSize: 18, fontFamily: "Helvetica-Bold" },
  h: { fontSize: 10, fontFamily: "Helvetica-Bold", color: NAVY, marginTop: 12, marginBottom: 5, textTransform: "uppercase", borderBottom: `1pt solid ${NAVY}`, paddingBottom: 2 },
  row: { flexDirection: "row", borderBottom: "0.5pt solid #CBD5E1", paddingVertical: 3 },
  box: { border: "1pt solid #0F172A", marginTop: 4 },
  boxHead: { backgroundColor: "#0F172A", color: "white", padding: 4, fontFamily: "Helvetica-Bold", fontSize: 8 },
  cell: { padding: 5, flex: 1 },
  k: { fontSize: 7, color: "#64748B" },
  v: { fontFamily: "Helvetica-Bold" },
  ok: { color: "#047857", fontFamily: "Helvetica-Bold" },
  bad: { color: "#B91C1C", fontFamily: "Helvetica-Bold" },
  badge: { backgroundColor: "#FEF3C7", color: GOLD, padding: "2 6", borderRadius: 6, marginRight: 4, fontFamily: "Helvetica-Bold", fontSize: 8 },
  footer: { position: "absolute", bottom: 18, left: 32, right: 32, fontSize: 7, color: "#64748B", flexDirection: "row", justifyContent: "space-between" },
});

type C = { legalName: string; dbaName: string | null; entityType: string; trade: string; einMasked: string; lara: string; gl: number; glExpires: string; additionalInsured: string; badges: string[]; bonded: boolean; davisBacon: boolean; hud: boolean; bio: string; years: number; zip: string };

export function BidPacketPdf({ target, ref, title, c, checks, refs, subs }: {
  target: string; ref: string; title: string; c: C;
  checks: { label: string; pass: boolean }[];
  refs: { contactName: string; companyName: string; projectSummary: string; rating: number | null }[];
  subs: { subCompanyName: string; trade: string; status: string; expiresAt: string }[];
}) {
  const foot = (
    <View style={s.footer} fixed>
      <Text>Assembled by Big Pivot / Sedart Trades Marketplace · {new Date().toLocaleDateString("en-US")}</Text>
      <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
    </View>
  );
  return (
    <Document title={`Bid Packet — ${c.legalName} — ${ref}`}>
      <Page size="LETTER" style={s.page}>
        <View style={s.band}>
          <Text style={{ fontSize: 8, color: "#FCD34D", fontFamily: "Helvetica-Bold", letterSpacing: 1.5 }}>SUBMISSION-READY BID PACKET</Text>
          <Text style={s.h1}>{c.legalName}</Text>
          <Text style={{ color: "#BFDBFE", marginTop: 3 }}>Prepared for: {target}{ref ? ` · Ref ${ref}` : ""}</Text>
          {title ? <Text style={{ color: "#BFDBFE" }}>{title}</Text> : null}
        </View>

        <Text style={s.h}>1. Compliance summary (No Jack Legs verification)</Text>
        {checks.map((k) => (
          <View key={k.label} style={s.row}><Text style={{ flex: 1 }}>{k.label}</Text><Text style={k.pass ? s.ok : s.bad}>{k.pass ? "VERIFIED" : "MISSING"}</Text></View>
        ))}

        <Text style={s.h}>2. W-9 status</Text>
        <Text>Form W-9 (Rev. March 2024) on file with Big Pivot. Taxpayer ID: {c.einMasked}. The full W-9 is provided directly to the agency on request; it is never attached to public documents.</Text>

        <Text style={s.h}>3. Certificate of insurance — holder preview</Text>
        <View style={s.box}>
          <Text style={s.boxHead}>ACORD 25 — CERTIFICATE OF LIABILITY INSURANCE (PREVIEW)</Text>
          <View style={{ flexDirection: "row" }}>
            <View style={s.cell}><Text style={s.k}>INSURED</Text><Text style={s.v}>{c.legalName}</Text><Text>Detroit, MI {c.zip}</Text></View>
            <View style={[s.cell, { backgroundColor: "#FEF3C7" }]}><Text style={s.k}>CERTIFICATE HOLDER</Text><Text style={s.v}>{target}</Text><Text>Detroit, Michigan</Text></View>
          </View>
          <View style={{ flexDirection: "row", borderTop: "0.5pt solid #0F172A" }}>
            <View style={s.cell}><Text style={s.k}>COMMERCIAL GENERAL LIABILITY · EACH OCCURRENCE</Text><Text style={s.v}>${c.gl.toLocaleString()}</Text></View>
            <View style={s.cell}><Text style={s.k}>POLICY EXPIRATION</Text><Text style={s.v}>{c.glExpires}</Text></View>
          </View>
          <View style={{ borderTop: "0.5pt solid #0F172A", padding: 5 }}><Text style={s.k}>ADDITIONAL INSURED</Text><Text>{target}{c.additionalInsured ? `; ${c.additionalInsured}` : ""}</Text></View>
        </View>
        <Text style={{ marginTop: 3, fontSize: 7, color: "#64748B" }}>Preview only. Request the issued certificate naming {target} from your insurance agent before submission.</Text>

        <Text style={s.h}>4. License & readiness</Text>
        <View style={s.row}><Text style={{ flex: 1 }}>Michigan LARA license</Text><Text style={s.v}>{c.lara}</Text></View>
        <View style={s.row}><Text style={{ flex: 1 }}>Entity type</Text><Text>{c.entityType.replace("_", " ")} · {c.years} years in business</Text></View>
        <View style={s.row}><Text style={{ flex: 1 }}>Performance & payment bonds</Text><Text>{c.bonded ? "Available" : "Not available"}</Text></View>
        <View style={s.row}><Text style={{ flex: 1 }}>Davis-Bacon certified payroll</Text><Text>{c.davisBacon ? "Ready" : "Not ready"}</Text></View>
        <View style={s.row}><Text style={{ flex: 1 }}>HUD Section 3 / Capital Fund</Text><Text>{c.hud ? "Ready" : "Not ready"}</Text></View>
        <View style={{ flexDirection: "row", marginTop: 6 }}>{[...c.badges, "No Jack Legs Verified"].map((b) => <Text key={b} style={s.badge}>{b}</Text>)}</View>
        {foot}
      </Page>
      <Page size="LETTER" style={s.page}>
        <Text style={s.h}>5. Capability statement</Text>
        <Text style={{ fontSize: 13, fontFamily: "Helvetica-Bold", color: NAVY }}>{c.dbaName ?? c.legalName}</Text>
        <Text style={{ marginBottom: 6 }}>{c.trade}</Text>
        <Text>{c.bio}</Text>
        <Text style={s.h}>6. Verified references</Text>
        {refs.length === 0 ? <Text>References pending verification.</Text> : refs.map((r) => (
          <View key={r.contactName} style={s.row}><Text style={{ flex: 1.2 }}>{r.contactName} · {r.companyName}</Text><Text style={{ flex: 2 }}>{r.projectSummary}</Text><Text>{r.rating ? `${r.rating}/5` : ""}</Text></View>
        ))}
        {subs.length > 0 && (
          <>
            <Text style={s.h}>7. Subcontractor insurance (Sub-Tier COI Vault)</Text>
            {subs.map((x) => <View key={x.subCompanyName} style={s.row}><Text style={{ flex: 1.5 }}>{x.subCompanyName}</Text><Text style={{ flex: 1 }}>{x.trade}</Text><Text style={{ flex: 1 }}>expires {x.expiresAt}</Text><Text style={x.status === "ACTIVE" ? s.ok : s.bad}>{x.status}</Text></View>)}
          </>
        )}
        <Text style={s.h}>Submission checklist</Text>
        <Text>☐ Register / sign in on the {target} supplier portal (Big Pivot never stores portal passwords)</Text>
        <Text>☐ Attach this packet and the issued ACORD 25 naming {target}</Text>
        <Text>☐ City of Detroit contracts: confirm you have a Blight Clearance (no unpaid blight tickets) from the Department of Appeals and Hearings</Text>
        <Text>☐ Complete the agency&apos;s bid form and pricing schedule</Text>
        <Text>☐ Submit before the posted close date and keep the confirmation receipt</Text>
        {foot}
      </Page>
    </Document>
  );
}
