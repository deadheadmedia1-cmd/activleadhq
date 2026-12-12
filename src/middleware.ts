import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

function isPublicForm(pathname: string): boolean {
  return pathname === "/f" || pathname.startsWith("/f/");
}

export function middleware(request: NextRequest): NextResponse {
  const response = NextResponse.next();
  if (isPublicForm(request.nextUrl.pathname)) {
    response.headers.set("Content-Security-Policy", "frame-ancestors *");
    return response;
  }
  response.headers.set("X-Frame-Options", "DENY");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icons/|.*\\.(?:png|svg|ico|webp)$).*)"],
};
