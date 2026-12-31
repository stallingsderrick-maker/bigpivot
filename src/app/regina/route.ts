import { NextResponse } from "next/server";

// Short share link for Regina's guided tour: turns on tour mode (slim bar, no site menus) and opens /tour.
export function GET() {
  // Relative redirect: behind Render's proxy req.url is localhost:10000
  const res = new NextResponse(null, { status: 307, headers: { Location: "/tour/why" } });
  const opts = { path: "/", sameSite: "lax" as const, maxAge: 60 * 60 * 24 * 14 };
  res.cookies.set("bp_tour", "1", opts);
  res.cookies.set("bp_role", "PUBLIC", opts);
  res.cookies.delete("bp_tour_c");
  res.cookies.set("bp_scheme", "civic", { ...opts, maxAge: 60 * 60 * 24 * 365 }); // start in blue; the Colors button flips through others
  return res;
}
