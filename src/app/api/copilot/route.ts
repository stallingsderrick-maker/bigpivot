import { getRole } from "@/lib/role";
import { chat, loadThread } from "@/lib/copilot";
import { prisma } from "@/lib/prisma";
import { aiAvailable } from "@/lib/ai";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

// Super Admin only.
async function guard() {
  return (await getRole()) === "SUPER_ADMIN";
}

export async function GET(req: Request) {
  if (!(await guard())) return new Response("Forbidden", { status: 403 });
  const threadId = new URL(req.url).searchParams.get("thread") || "main";
  const [rows, threads, changes] = await Promise.all([
    loadThread(threadId),
    prisma.copilotMessage.groupBy({ by: ["threadId"], _max: { createdAt: true }, orderBy: { _max: { createdAt: "desc" } }, take: 20 }),
    prisma.changeRequest.findMany({ orderBy: { createdAt: "desc" }, take: 10 }),
  ]);
  return Response.json({
    mode: aiAvailable() ? "claude" : "demo",
    messages: rows.filter((r) => r.displayText).map((r) => ({ id: r.id, role: r.role, text: r.displayText, at: r.createdAt })),
    threads: threads.map((t) => ({ id: t.threadId, last: t._max.createdAt })),
    changes,
  });
}

export async function POST(req: Request) {
  if (!(await guard())) return new Response("Forbidden", { status: 403 });
  const { text, threadId, pagePath } = (await req.json()) as { text?: string; threadId?: string; pagePath?: string };
  if (!text?.trim()) return Response.json({ error: "Empty message" }, { status: 400 });
  try {
    const r = await chat(threadId || "main", text.trim().slice(0, 4000), pagePath || "/");
    return Response.json(r);
  } catch (e) {
    console.error("[copilot]", e);
    return Response.json({ error: e instanceof Error ? e.message : "Co-Pilot failed" }, { status: 500 });
  }
}
