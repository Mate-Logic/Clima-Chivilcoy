const ATTEMPTS = 2;

export async function fetchSource(
  label: string,
  url: string,
  headers: Record<string, string>,
  timeoutMs: number,
): Promise<string> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    const start = Date.now();
    try {
      const response = await fetch(url, {
        headers,
        signal: AbortSignal.timeout(timeoutMs),
        cache: "no-store",
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.text();
    } catch (error) {
      lastError = error;
      console.error(
        `[fuentes] ${label}: intento ${attempt}/${ATTEMPTS} falló tras ${Date.now() - start} ms: ${String(error)}`,
      );
    }
  }
  throw lastError;
}
