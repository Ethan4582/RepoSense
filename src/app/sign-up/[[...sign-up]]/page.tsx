import { GoogleSignUp } from "../google-sign-up";

export const runtime = "edge";

export default function Page() {
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <GoogleSignUp />
    </div>
  );
}
