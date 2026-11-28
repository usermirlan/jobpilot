"use client";
/** Browser-side calls go through the Next route handler /api/p/* which adds the httpOnly token. */
export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function call<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch(`/api/p${path}`, {
    method,
    headers: body !== undefined ? { "content-type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401) { window.location.href = "/login?expired=1"; throw new ApiError(401, "unauthorized"); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const m = (data as { message?: string | string[] }).message;
    throw new ApiError(res.status, Array.isArray(m) ? m.join(", ") : m ?? `Error ${res.status}`);
  }
  return data as T;
}
