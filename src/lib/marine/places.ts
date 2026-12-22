const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
// hoursJson like {"mon":"8-18"}; "" or missing = closed; "{}" = always open (e.g. a sandbar)
export function openNow(hoursJson: string, d = new Date()) {
  const h = JSON.parse(hoursJson || "{}") as Record<string, string>;
  if (!Object.keys(h).length) return { open: true, label: "Open anytime" };
  const today = h[DAYS[d.getDay()]];
  if (!today) return { open: false, label: "Closed today" };
  const [a, b] = today.split("-").map(Number);
  const hr = d.getHours() + d.getMinutes() / 60;
  const fmt = (x: number) => `${((x + 11) % 12) + 1}${x < 12 ? "am" : "pm"}`;
  return hr >= a && hr < b ? { open: true, label: `Open until ${fmt(b)}` } : { open: false, label: `Hours today ${fmt(a)}–${fmt(b)}` };
}
