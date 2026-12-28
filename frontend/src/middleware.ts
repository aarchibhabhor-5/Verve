import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

const AUTH_COOKIE_NAME = "verve_token";

function getLoginPathForRoute(pathname: string): string {
  return pathname.startsWith("/creator") ? "/creator/login" : "/brand/login";
}

function getJwtSecretBytes(): Uint8Array | null {
  const secret =
    process.env.JWT_SECRET ||
    (process.env.NODE_ENV !== "production"
      ? "dev-verve-jwt-secret-change-in-production-32chars"
      : undefined);

  return secret ? new TextEncoder().encode(secret) : null;
}

/** Enforces role-based portal boundaries (`/brand/*` vs `/creator/*`) using `jose` JWT checks. */
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/brand/login" || pathname === "/creator/login") {
    return NextResponse.next();
  }

  const isBrandRoute = pathname === "/brand" || pathname.startsWith("/brand/");
  const isCreatorRoute = pathname === "/creator" || pathname.startsWith("/creator/");

  if (!isBrandRoute && !isCreatorRoute) {
    return NextResponse.next();
  }

  const rawToken = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  if (!rawToken) {
    if (process.env.AUTH_MIDDLEWARE_ENFORCED === "true") {
      const loginUrl = new URL(getLoginPathForRoute(pathname), request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  const secretBytes = getJwtSecretBytes();
  if (!secretBytes) {
    return NextResponse.redirect(new URL(getLoginPathForRoute(pathname), request.url));
  }

  try {
    const { payload } = await jwtVerify(rawToken, secretBytes, {
      algorithms: ["HS256"]
    });

    const accountType = payload.accountType;
    if (isBrandRoute && accountType !== "BRAND") {
      return NextResponse.redirect(new URL("/creator/dashboard", request.url));
    }
    if (isCreatorRoute && accountType !== "CREATOR") {
      return NextResponse.redirect(new URL("/brand/dashboard", request.url));
    }

    return NextResponse.next();
  } catch {
    const response = NextResponse.redirect(new URL(getLoginPathForRoute(pathname), request.url));
    response.cookies.delete(AUTH_COOKIE_NAME);
    return response;
  }
}

export const config = {
  matcher: ["/brand/:path*", "/creator/:path*"]
};
