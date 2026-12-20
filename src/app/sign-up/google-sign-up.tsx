"use client";

import { SignUp, useSignIn } from "@clerk/nextjs";
import { usePathname } from "next/navigation";
import { useState } from "react";

export function GoogleSignUp() {
  const pathname = usePathname();
  const { isLoaded, signIn } = useSignIn();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);

  async function continueWithGoogle() {
    if (!isLoaded || pending) return;

    setPending(true);
    setError(false);
    try {
      // Clerk checks the verified Google identity during sign-in. Its callback
      // can transfer that verification into sign-up for a first-time user.
      await signIn.authenticateWithRedirect({
        strategy: "oauth_google",
        redirectUrl: "/sign-up/google-callback",
        redirectUrlComplete: "/sync-user",
      });
    } catch {
      setPending(false);
      setError(true);
    }
  }

  return (
    <div className="flex w-full flex-col items-center gap-4">
      {pathname === "/sign-up" && (
        <div className="flex w-full max-w-[25rem] flex-col gap-2">
          <button
            className="w-full rounded-md border border-border bg-background px-4 py-2.5 text-sm font-medium shadow-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60"
            type="button"
            disabled={!isLoaded || pending}
            onClick={continueWithGoogle}
          >
            {pending ? "Connecting to Google…" : "Continue with Google"}
          </button>
          {error && (
            <p className="text-sm text-destructive" role="alert">
              Couldn’t connect to Google. Please try again.
            </p>
          )}
        </div>
      )}
      <SignUp
        forceRedirectUrl="/sync-user"
        fallbackRedirectUrl="/dashboard"
        appearance={{
          elements: {
            // Clerk sets display on these elements. Apply the override through
            // its appearance API so the component styles cannot undo it.
            socialButtonsBlockButton__google: { display: "none" },
            socialButtonsIconButton__google: { display: "none" },
            dividerRow: { display: "none" },
          },
        }}
      />
    </div>
  );
}
