// Retry transient edge failures only. A 404 is a visibility decision.
export async function fetchPublicWiki(url: string, signal: AbortSignal): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    signal.throwIfAborted();
    try {
      const response = await fetch(url, { cache: 'no-store', signal });
      if (response.status < 500 || attempt === 2) return response;
    } catch (error) {
      if (signal.aborted || attempt === 2) throw error;
    }
    await new Promise((resolve) => setTimeout(resolve, 250 * 2 ** attempt));
  }
}
