import { AuthenticateWithRedirectCallback } from "@clerk/nextjs";

export const runtime = "edge";

export default function GoogleCallbackPage() {
  return (
    <>
      <AuthenticateWithRedirectCallback
        transferable
        signInUrl="/sign-in"
        signUpUrl="/sign-up"
        continueSignUpUrl="/sign-up/continue"
        signInForceRedirectUrl="/sync-user"
        signUpForceRedirectUrl="/sync-user"
      />
      <div id="clerk-captcha" />
    </>
  );
}
