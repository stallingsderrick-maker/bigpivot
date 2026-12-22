import { NextResponse, type NextRequest } from "next/server";

// Tells the root layout which page is being rendered, so /marine can use its own look (no Big Pivot header).
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set("x-bp-path", request.nextUrl.pathname);
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"] };
