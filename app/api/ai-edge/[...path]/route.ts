import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";

const ALLOWED_PREFIXES = [
  "api/personnel",
  "api/strangers",
  "api/evidence",
  "api/enroll",
  "api/enroll_capture",
  "api/enroll_status",
  "api/reload_brain",
];

function getAiEdgeBaseUrl(): string {
  return (
    process.env.AI_EDGE_URL ||
    process.env.NEXT_PUBLIC_AI_EDGE_URL ||
    process.env.NEXT_PUBLIC_AI_API_URL ||
    "http://127.0.0.1:5000"
  ).replace(/\/+$/, "");
}

function getAiEdgeApiKey(): string {
  return (
    process.env.AI_EDGE_API_KEY ||
    process.env.NEXT_PUBLIC_AI_EDGE_API_KEY ||
    ""
  ).trim();
}

function isAllowedPath(segments: string[]): string | null {
  const joined = segments.join("/");
  if (!joined || joined.includes("..")) return null;
  const allowed = ALLOWED_PREFIXES.some(
    (prefix) => joined === prefix || joined.startsWith(`${prefix}/`)
  );
  return allowed ? joined : null;
}

async function handleProxy(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") {
    return NextResponse.json({ ok: false, message: "Forbidden" }, { status: 403 });
  }

  const { path } = await context.params;
  const safePath = isAllowedPath(path);
  if (!safePath) {
    return NextResponse.json({ ok: false, message: "Path not allowed" }, { status: 400 });
  }

  const baseUrl = getAiEdgeBaseUrl();
  const targetUrl = new URL(`${baseUrl}/${safePath}`);
  request.nextUrl.searchParams.forEach((value, key) => {
    targetUrl.searchParams.append(key, value);
  });

  const headers = new Headers();
  const apiKey = getAiEdgeApiKey();
  if (apiKey) {
    headers.set("X-API-Key", apiKey);
  }

  const contentType = request.headers.get("content-type");
  let body: BodyInit | undefined;

  if (request.method !== "GET" && request.method !== "HEAD") {
    if (contentType?.includes("multipart/form-data")) {
      body = await request.formData();
    } else {
      if (contentType) headers.set("Content-Type", contentType);
      body = await request.text();
    }
  }

  const timeoutMs = safePath.startsWith("api/enroll") ? 60_000 : 8_000;

  try {
    const upstream = await fetch(targetUrl.toString(), {
      method: request.method,
      headers,
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });

    const upstreamType = upstream.headers.get("content-type") || "application/json";
    const text = await upstream.text();
    return new NextResponse(text, {
      status: upstream.status,
      headers: { "Content-Type": upstreamType },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Server AI tidak dapat dihubungi.";
    return NextResponse.json(
      { ok: false, message: `AI Edge offline: ${message}` },
      { status: 502 }
    );
  }
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return handleProxy(request, context);
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return handleProxy(request, context);
}
