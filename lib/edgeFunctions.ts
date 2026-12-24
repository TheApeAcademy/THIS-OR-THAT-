/**
 * Calls an edge function from the browser, by way of /api/fn. The functions
 * send no CORS headers, so a browser can't call them directly.
 */
export async function invokeEdgeFunction<T>(name: string, body?: unknown): Promise<{ data: T | null; error: Error | null }> {
  try {
    const res = await fetch(`/api/fn/${name}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body ?? {}),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) return { data: null, error: new Error(json?.error ?? "Something went wrong. Try again.") };
    return { data: json as T, error: null };
  } catch {
    return { data: null, error: new Error("Couldn't connect. Check your connection and try again.") };
  }
}
