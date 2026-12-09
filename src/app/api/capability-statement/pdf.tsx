import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { CapabilityData } from "@/lib/capability";

const NAVY = "#1E3A8A";
const BLUE = "#2563EB";
const GOLD = "#D97706";
const SLATE = "#F8FAFC";

const s = StyleSheet.create({
  page: { padding: 0, fontSize: 9, fontFamily: "Helvetica", color: "#0F172A" },
  header: { backgroundColor: NAVY, color: "white", padding: 24, paddingBottom: 18 },
  title: { fontSize: 20, fontFamily: "Helvetica-Bold" },
  tag: { fontSize: 10, color: "#BFDBFE", marginTop: 4 },
  goldBar: { height: 4, backgroundColor: "#F59E0B" },
  body: { flexDirection: "row", padding: 24, gap: 18 },
  left: { flex: 1.6 },
  right: { flex: 1, backgroundColor: SLATE, padding: 12, borderRadius: 4 },
  h: { fontSize: 10, fontFamily: "Helvetica-Bold", color: NAVY, marginBottom: 5, marginTop: 12, textTransform: "uppercase", letterSpacing: 0.8, borderBottom: `1pt solid ${BLUE}`, paddingBottom: 2 },
  p: { lineHeight: 1.45 },
  li: { flexDirection: "row", marginBottom: 3 },
  bullet: { width: 10, color: GOLD, fontFamily: "Helvetica-Bold" },
  row: { flexDirection: "row", borderBottom: "0.5pt solid #CBD5E1", paddingVertical: 4 },
  th: { fontFamily: "Helvetica-Bold", color: NAVY },
  kv: { marginBottom: 5 },
  k: { fontSize: 7, color: "#64748B", textTransform: "uppercase" },
  v: { fontFamily: "Helvetica-Bold" },
  badge: { backgroundColor: "#FEF3C7", color: GOLD, padding: "3 6", borderRadius: 8, marginRight: 4, marginBottom: 4, fontFamily: "Helvetica-Bold", fontSize: 8 },
  footer: { position: "absolute", bottom: 16, left: 24, right: 24, fontSize: 7, color: "#64748B", flexDirection: "row", justifyContent: "space-between" },
});

const Bullets = ({ items }: { items: string[] }) => (
  <View>
    {items.filter(Boolean).map((t, i) => (
      <View key={i} style={s.li}><Text style={s.bullet}>■</Text><Text style={{ flex: 1 }}>{t}</Text></View>
    ))}
  </View>
);

export function CapabilityPdf({ d }: { d: CapabilityData }) {
  return (
    <Document title={`${d.companyName} — Capability Statement`}>
      <Page size="LETTER" style={s.page}>
        <View style={s.header}>
          <Text style={{ fontSize: 8, color: "#FCD34D", fontFamily: "Helvetica-Bold", letterSpacing: 1.5 }}>CAPABILITY STATEMENT</Text>
          <Text style={s.title}>{d.companyName}</Text>
          <Text style={s.tag}>{d.tagline}</Text>
        </View>
        <View style={s.goldBar} />
        <View style={s.body}>
          <View style={s.left}>
            <Text style={[s.h, { marginTop: 0 }]}>Company Overview</Text>
            <Text style={s.p}>{d.overview}</Text>
            <Text style={s.h}>Core Competencies</Text>
            <Bullets items={d.coreCompetencies} />
            <Text style={s.h}>Differentiators</Text>
            <Bullets items={d.differentiators} />
            <Text style={s.h}>Past Performance</Text>
            <View style={[s.row, { borderBottom: `1pt solid ${NAVY}` }]}>
              <Text style={[s.th, { flex: 1.2 }]}>Client</Text>
              <Text style={[s.th, { flex: 1.8 }]}>Project</Text>
              <Text style={[s.th, { flex: 0.8, textAlign: "right" }]}>Value</Text>
              <Text style={[s.th, { flex: 0.5, textAlign: "right" }]}>Year</Text>
            </View>
            {d.pastPerformance.filter((p) => p.client).map((p, i) => (
              <View key={i} style={s.row}>
                <Text style={{ flex: 1.2 }}>{p.client}</Text>
                <Text style={{ flex: 1.8 }}>{p.project}</Text>
                <Text style={{ flex: 0.8, textAlign: "right" }}>{p.value}</Text>
                <Text style={{ flex: 0.5, textAlign: "right" }}>{p.year}</Text>
              </View>
            ))}
          </View>
          <View style={s.right}>
            <Text style={[s.h, { marginTop: 0 }]}>Company Data</Text>
            {[
              ["UEI", d.uei], ["CAGE", d.cage], ["EIN", d.einMasked], ["MI LARA License", d.laraLicense],
              ["General Liability", d.glCoverage], ["Bonding Capacity", d.bonding],
            ].filter(([, v]) => v).map(([k, v]) => (
              <View key={k} style={s.kv}><Text style={s.k}>{k}</Text><Text style={s.v}>{v}</Text></View>
            ))}
            <Text style={s.h}>NAICS Codes</Text>
            <Bullets items={d.naics} />
            <Text style={s.h}>Certifications</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              {d.certifications.filter(Boolean).map((c) => <Text key={c} style={s.badge}>{c}</Text>)}
              <Text style={s.badge}>No Jack Legs Verified</Text>
            </View>
            <Text style={s.h}>Point of Contact</Text>
            <Text style={s.v}>{d.contactName}</Text>
            <Text>{d.contactTitle}</Text>
            <Text style={{ marginTop: 4 }}>{d.phone}</Text>
            <Text style={{ color: BLUE }}>{d.email}</Text>
            <Text style={{ marginTop: 4 }}>{d.address}</Text>
          </View>
        </View>
        <View style={s.footer} fixed>
          <Text>Generated by Big Pivot / Sedart Trades Marketplace</Text>
          <Text>Verified contractor profile · {new Date().toLocaleDateString("en-US")}</Text>
        </View>
      </Page>
    </Document>
  );
}
