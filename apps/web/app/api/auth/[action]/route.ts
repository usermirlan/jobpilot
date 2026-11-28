import { NextRequest, NextResponse } from "next/server";
import { API_URL, TOKEN_COOKIE } from "@/lib/server";

const MAX_AGE = 60 * 60 * 24 * 30;

export async function POST(req: NextRequest, ctx: { params: Promise<{ action: string }> }) {
  const { action } = await ctx.params;
  if (action === "logout") {
    const res = NextResponse.json({ ok: true });
    res.cookies.delete(TOKEN_COOKIE);
    return res;
  }
  if (action !== "login" && action !== "register") return NextResponse.json({ message: "Not found" }, { status: 404 });
  const upstream = await fetch(`${API_URL}/auth/${action}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: await req.text(),
  }).catch(() => null);
  if (!upstream) return NextResponse.json({ message: "API иштебей жатат. Backend'ди иштетиңиз." }, { status: 502 });
  const data = await upstream.json().catch(() => ({}));
  if (!upstream.ok) return NextResponse.json(data, { status: upstream.status });
  const res = NextResponse.json({ user: data.user });
  res.cookies.set(TOKEN_COOKIE, data.token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: MAX_AGE,
  });
  return res;
}
