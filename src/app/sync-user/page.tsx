"use client";

import { finishSignIn } from "./finish-sign-in";
import { useEffect, useState } from "react";

export default function SyncUserPage() {
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      controller.abort();
      setFailed(true);
    }, 15000);

    void finishSignIn(controller.signal)
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      })
      .finally(() => window.clearTimeout(timeout));

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [attempt]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 text-sm">
      {failed ? (
        <>
          <p role="alert">We couldn’t load your workspace.</p>
          <button
            type="button"
            className="underline"
            onClick={() => {
              setFailed(false);
              setAttempt((value) => value + 1);
            }}
          >
            Try again
          </button>
        </>
      ) : (
        <p role="status">Opening your workspace…</p>
      )}
    </main>
  );
}
