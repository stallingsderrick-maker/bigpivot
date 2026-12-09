import { importDigestCsv } from "./digest";
import { setStatus, getStatus } from "./status";

export type FeedStatus = { state: "LIVE" | "CACHED_FALLBACK" | "NOT_CONFIGURED"; message: string; lastOkAt?: string; rows?: number };

// Pulls a live bid feed when BID_FEED_URL points at a CSV export. If the source is down,
// the board keeps serving the last good (cached) rows and the watchdog alerts the Super Admin.
export async function refreshBidFeed(): Promise<FeedStatus> {
  const url = process.env.BID_FEED_URL;
  if (!url) {
    const s: FeedStatus = { state: "NOT_CONFIGURED", message: "No live feed configured (set BID_FEED_URL). Showing imported/sample rows." };
    await setStatus("bidFeed", s);
    return s;
  }
  const prev = await getStatus<FeedStatus>("bidFeed");
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000), cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { imported } = await importDigestCsv(await res.text(), { isSample: false });
    const s: FeedStatus = { state: "LIVE", message: `Imported ${imported} rows from live feed.`, lastOkAt: new Date().toISOString(), rows: imported };
    await setStatus("bidFeed", s);
    return s;
  } catch (e) {
    const s: FeedStatus = {
      state: "CACHED_FALLBACK",
      message: `Live feed failed (${e instanceof Error ? e.message : "error"}). Serving cached rows.`,
      lastOkAt: prev?.value.lastOkAt,
    };
    await setStatus("bidFeed", s);
    return s;
  }
}
