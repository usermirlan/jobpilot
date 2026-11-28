import { NextRequest, NextResponse } from "next/server";

const PUBLIC = ["/login", "/register"];

export function proxy(req: NextRequest) {
  const authed = req.cookies.has("jp_token");
  const isPublic = PUBLIC.includes(req.nextUrl.pathname);
  if (!authed && !isPublic) return NextResponse.redirect(new URL("/login", req.url));
  if (authed && isPublic && !req.nextUrl.searchParams.has("expired")) return NextResponse.redirect(new URL("/", req.url));
  return NextResponse.next();
}

export const config = { matcher: ["/((?!api|_next|favicon|.*\\.).*)"] };
