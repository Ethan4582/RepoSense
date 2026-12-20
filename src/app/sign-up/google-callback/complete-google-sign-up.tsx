"use client";

import { useAuth, useClerk } from "@clerk/nextjs";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export function CompleteGoogleSignUp() {
  const clerk = useClerk();
  const { isLoaded } = useAuth();
  const started = useRef(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!isLoaded || started.current) return;
    started.current = true;

    void clerk.handleRedirectCallback(
      {
        transferable: true,
        signInUrl: "/sign-in",
        signUpUrl: "/sign-up",
        continueSignUpUrl: "/sign-up/continue",
        signInForceRedirectUrl: "/sync-user",
        signUpForceRedirectUrl: "/sync-user",
      },
      async (to) => {
        const destination = new URL(to, window.location.origin);
        if (
          destination.origin === window.location.origin &&
          destination.pathname === "/sync-user"
        ) {
          // Load the route with the newly established session and let the
          // browser follow the server's redirect to the workspace.
          window.location.replace(destination.href);
          return;
        }
        await clerk.navigate(to);
      },
    ).catch(() => setError(true));
  }, [clerk, isLoaded]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 p-4 text-center">
      <div id="clerk-captcha" />
      {error ? (
        <>
          <p role="alert">Couldn’t finish signing in with Google.</p>
          <Link href="/sign-up" className="underline">Try again</Link>
        </>
      ) : (
        <p role="status" className="text-muted-foreground">Finishing Google sign-in…</p>
      )}
    </main>
  );
}
