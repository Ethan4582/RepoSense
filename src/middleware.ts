import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse, type NextMiddleware } from "next/server";

const isPublicRoute = createRouteMatcher([
  "/",
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/api/health",
  "/api/public(.*)",
  "/wiki(.*)",
  "/explore(.*)",
]);

const withClerk = clerkMiddleware(async (auth, req) => {
  if (!isPublicRoute(req)) {
    await auth.protect();
  }

  const response = NextResponse.next();
  if (!isPublicRoute(req)) {
    response.headers.set("Cache-Control", "private, no-store, max-age=0");
  }
  return response;
});

// Preview deployments can render public pages without a Clerk backend key.
// Never allow an unauthenticated request through to a protected handler.
const middleware: NextMiddleware = (req, event) => {
  if (process.env.CLERK_SECRET_KEY) return withClerk(req, event);
  if (isPublicRoute(req)) return NextResponse.next();
  return new NextResponse("Authentication is unavailable.", {
    status: 503,
    headers: { "Cache-Control": "no-store" },
  });
};

export default middleware;

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
};
