import { NextResponse, type NextRequest } from "next/server";

export function proxy(request: NextRequest) {
  if (request.method === "GET" || request.method === "HEAD") return NextResponse.next();
  return Response.json({ error: "Submit plan changes through the checkout form." }, {
    status: 405, headers: { Allow: "GET, HEAD", "Cache-Control": "no-store" },
  });
}

export const config = { matcher: "/subscription" };
