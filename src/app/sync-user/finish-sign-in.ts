export async function finishSignIn(signal: AbortSignal) {
  const response = await fetch("/api/sync-user", {
    method: "POST",
    signal,
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Account sync failed");
  const { destination } = (await response.json()) as { destination: unknown };
  if (destination !== "/dashboard" && destination !== "/create") {
    throw new Error("Invalid workspace destination");
  }
  if (!signal.aborted) window.location.replace(destination);
}
