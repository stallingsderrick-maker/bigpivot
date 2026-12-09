import { getRole } from "@/lib/role";
import { friendlyAiError, redactSecrets } from "@/lib/secrets";
import { chat, loadThread, type PageContext } from "@/lib/copilot";
import { canUseModule } from "@/lib/rollouts";
import { prisma } from "@/lib/prisma";
import { aiAvailable } from "@/lib/ai";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

// Derrick always; Regina only once the Co-Pilot is rolled out to her view.
async function guard() {
  const role = await getRole();
  return (await canUseModule(role, "copilot")) ? role : null;
}

export async function GET(req: Request) {
  const role = await guard();
  if (!role) return new Response("Not found", { status: 404 });
  const requested = new URL(req.url).searchParams.get("thread") || "main";
  const threadId = role === "SUPER_ADMIN" ? requested : requested.startsWith("regina") ? requested : `regina-${requested}`;
  const [rows, threads, changes] = await Promise.all([
    loadThread(threadId),
    prisma.copilotMessage.groupBy({ by: ["threadId"], where: role === "SUPER_ADMIN" ? {} : { threadId: { startsWith: "regina" } }, _max: { createdAt: true }, orderBy: { _max: { createdAt: "desc" } }, take: 20 }),
    prisma.changeRequest.findMany({ where: role === "SUPER_ADMIN" ? {} : { createdBy: "Regina" }, orderBy: { createdAt: "desc" }, take: 10 }),
  ]);
  return Response.json({
    mode: aiAvailable() ? "claude" : "demo",
    messages: rows.filter((r) => r.displayText).map((r) => ({ id: r.id, role: r.role, text: r.displayText, at: r.createdAt })),
    threads: threads.map((t) => ({ id: t.threadId, last: t._max.createdAt })),
    changes,
  });
}

export async function POST(req: Request) {
  const role = await guard();
  if (!role) return new Response("Not found", { status: 404 });
  const { text, threadId, context } = (await req.json()) as { text?: string; threadId?: string; context?: PageContext };
  if (!text?.trim()) return Response.json({ error: "Empty message" }, { status: 400 });
  try {
    const t = threadId || "main";
    const r = await chat(role === "SUPER_ADMIN" ? t : t.startsWith("regina") ? t : `regina-${t}`, text.trim().slice(0, 4000), context ?? {}, role === "SUPER_ADMIN" ? "Derrick" : "Regina");
    return Response.json(r);
  } catch (e) {
    console.error("[copilot]", redactSecrets(e instanceof Error ? e.message : String(e)));
    return Response.json({ error: friendlyAiError(e) }, { status: 500 });
  }
}
