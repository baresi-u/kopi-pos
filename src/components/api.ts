/** Pemanggil API sederhana untuk komponen client. Melempar Error dengan pesan dari server. */
export async function api<T = Record<string, unknown>>(
  url: string,
  method: 'POST' | 'PATCH' | 'DELETE' = 'POST',
  body?: unknown,
): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || 'Terjadi kesalahan');
  return data as T;
}
