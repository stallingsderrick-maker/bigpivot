import { LifeBuoy } from "lucide-react";
import { ReplyForm } from "./Forms";
import { MediaGallery } from "../Media";

type Post = { id: string; kind: string; author: string; body: string; replies: string; createdAt: Date; marina: string; scope: string };
const KIND: Record<string, string> = { HELP: "Help needed", QUESTION: "Question", TRIP: "Trip", EVENT: "Event", FORSALE: "For sale / wanted", CHAT: "" };

export function Posts({ posts }: { posts: Post[] }) {
  if (!posts.length) return <p className="text-sm text-slate-500">No posts yet — start the conversation.</p>;
  return (
    <ul className="space-y-2">
      {posts.map((p) => {
        const replies = JSON.parse(p.replies || "[]") as { author: string; text: string }[];
        return (
          <li key={p.id} className={`rounded-xl border p-3 ${p.kind === "HELP" ? "border-red-200 bg-red-50/50" : "border-slate-200"}`}>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              {p.kind === "HELP" && <LifeBuoy className="h-3.5 w-3.5 text-red-600" />}
              {KIND[p.kind] && <span className="font-semibold text-slate-700">{KIND[p.kind]}</span>}
              <span><b className="text-slate-800">{p.author}</b> · {p.createdAt.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span>
              {p.marina && <span>· {p.marina}</span>}
            </div>
            <p className="mt-1 text-sm text-slate-800">{p.body}</p>
            <MediaGallery targetType="POST" targetId={p.id} />
            {replies.length > 0 && <ul className="mt-2 space-y-1 border-l-2 border-slate-200 pl-3 text-sm">{replies.map((r, i) => <li key={i}><b className="text-slate-800">{r.author}:</b> <span className="text-slate-700">{r.text}</span></li>)}</ul>}
            <ReplyForm postId={p.id} />
          </li>
        );
      })}
    </ul>
  );
}
