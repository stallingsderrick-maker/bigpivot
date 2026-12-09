import Link from "next/link";
import { Mail, MessageSquare, Bell } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getRole } from "@/lib/role";
import { markAllRead, notificationScope } from "@/app/actions";

export const metadata = { title: "Notifications · Big Pivot" };

const ICON = { IN_APP: Bell, EMAIL: Mail, SMS: MessageSquare } as const;

export default async function NotificationsPage() {
  const role = await getRole();
  const scope = await notificationScope(role);
  if (!scope) return <div className="mx-auto max-w-lg px-4 py-24 text-center text-slate-600">Switch to a contractor, buyer or staff role to see notifications.</div>;
  const items = await prisma.notification.findMany({ where: scope, orderBy: { createdAt: "desc" }, take: 100 });
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="section-title">Notification Center</h1>
          <p className="text-slate-600">Every alert sent to you — in-app, email and SMS. (Email/SMS are simulated until a provider is connected.)</p>
        </div>
        <form action={markAllRead}><button className="btn-secondary">Mark all read</button></form>
      </div>
      <ul className="mt-6 space-y-2">
        {items.length === 0 && <li className="card p-6 text-center text-slate-500">No notifications yet.</li>}
        {items.map((n) => {
          const Icon = ICON[n.channel as keyof typeof ICON] ?? Bell;
          return (
            <li key={n.id} className={`card flex gap-3 p-4 ${n.readAt || n.channel !== "IN_APP" ? "" : "border-l-4 border-l-brand"}`}>
              <Icon className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
              <div className="flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">{n.link ? <Link href={n.link} className="hover:underline">{n.title}</Link> : n.title}</span>
                  <span className="text-xs text-slate-400">{n.channel !== "IN_APP" && <span className="badge-blue mr-2">{n.channel} · {n.deliveryStatus.toLowerCase()}</span>}{n.createdAt.toLocaleString()}</span>
                </div>
                <p className="mt-1 whitespace-pre-line text-sm text-slate-600">{n.body}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
