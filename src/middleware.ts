import { NextResponse } from "next/server";

export function middleware() {
  // Temporarily allow all requests to pass through; auth is enforced in server components/pages.
  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/app/:path*", "/login", "/register"],
};

