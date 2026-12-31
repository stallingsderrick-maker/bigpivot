import { NextResponse } from "next/server";

// Short share link for Regina's guided tour: turns on tour mode (slim bar, no site menus) and opens /tour.
export function GET(req: Request) {
  const res = NextResponse.redirect(new URL("/tour", req.url));
  const opts = { path: "/", sameSite: "lax" as const, maxAge: 60 * 60 * 24 * 14 };
  res.cookies.set("bp_tour", "1", opts);
  res.cookies.set("bp_role", "PUBLIC", opts);
  res.cookies.delete("bp_tour_c");
  return res;
}
