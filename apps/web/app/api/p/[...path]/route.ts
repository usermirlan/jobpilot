import { NextRequest, NextResponse } from "next/server";
import { isLang, LANG_COOKIE } from "@/lib/i18n";
import { API_URL, TOKEN_COOKIE } from "@/lib/server";

async function forward(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  const token = req.cookies.get(TOKEN_COOKIE)?.value;
  if (!token) return NextResponse.json({ message: "unauthorized" }, { status: 401 });
  const url = `${API_URL}/${path.map(encodeURIComponent).join("/")}${req.nextUrl.search}`;
  const hasBody = !["GET", "HEAD"].includes(req.method);
  const upstream = await fetch(url, {
    method: req.method,
    headers: {
      authorization: `Bearer ${token}`,
      ...(hasBody ? { "content-type": "application/json" } : {}),
      ...(isLang(req.cookies.get(LANG_COOKIE)?.value) ? { "x-lang": req.cookies.get(LANG_COOKIE)!.value } : {}),
    },
    body: hasBody ? await req.text() : undefined,
    cache: "no-store",
  }).catch(() => null);
  if (!upstream) return NextResponse.json({ message: "API is unreachable" }, { status: 502 });
  return new NextResponse(upstream.body, { status: upstream.status, headers: { "content-type": upstream.headers.get("content-type") ?? "application/json" } });
}

export { forward as GET, forward as POST, forward as PATCH, forward as PUT, forward as DELETE };
