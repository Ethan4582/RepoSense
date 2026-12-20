"use client";

import { SignUp, useSignIn } from "@clerk/nextjs";
import { usePathname } from "next/navigation";
import { useRef, useState, type MouseEvent } from "react";

const googleButtonClass = "reposense-google-sign-up";

export function GoogleSignUp() {
  const pathname = usePathname();
  const { isLoaded, signIn } = useSignIn();
  const pending = useRef(false);
  const [error, setError] = useState(false);

  async function continueWithGoogle(event: MouseEvent<HTMLDivElement>) {
    if (
      pathname !== "/sign-up" ||
      !(event.target instanceof Element) ||
      !event.target.closest(`button.${googleButtonClass}`)
    ) {
      return;
    }

    // Keep Clerk's native button in the card, but start Google through sign-in
    // so Clerk can transfer verified first-time users to sign-up.
    event.preventDefault();
    event.stopPropagation();
    if (!isLoaded || pending.current) return;

    pending.current = true;
    setError(false);
    try {
      await signIn.authenticateWithRedirect({
        strategy: "oauth_google",
        redirectUrl: "/sign-up/google-callback",
        redirectUrlComplete: "/sync-user",
      });
    } catch {
      pending.current = false;
      setError(true);
    }
  }

  return (
    <div className="flex w-full flex-col items-center gap-4" onClickCapture={continueWithGoogle}>
      <SignUp
        forceRedirectUrl="/sync-user"
        fallbackRedirectUrl="/dashboard"
        appearance={{
          elements: {
            socialButtonsBlockButton__google: googleButtonClass,
            socialButtonsIconButton__google: googleButtonClass,
          },
        }}
      />
      {error && (
        <p className="text-sm text-destructive" role="alert">
          Couldn’t connect to Google. Please try again.
        </p>
      )}
    </div>
  );
}
