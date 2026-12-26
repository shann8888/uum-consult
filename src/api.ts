import { useCallback, useEffect, useState } from 'react';

export class ApiError extends Error {
  constructor(public status: number, message: string, public currentStatus?: string, public fields?: Record<string, string>) { super(message); }
}

export async function api<T>(url: string, method = 'GET', body: unknown = {}, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`/api${url}`, {
    method, signal, credentials: 'same-origin',
    ...(method === 'GET' ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null) as { error?: string; currentStatus?: string; fields?: Record<string, string> } | null;
    if (response.status === 401 && url !== '/auth/login') window.dispatchEvent(new Event('consult-session-expired'));
    throw new ApiError(response.status, data?.error || 'Could not connect to UUM Consult.', data?.currentStatus, data?.fields);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export const message = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong. Please try again.';

export function useResource<T>(url: string, active = true) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(active);
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion((value) => value + 1), []);
  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    setLoading(true);
    setError('');
    api<T>(url, 'GET', undefined, controller.signal).then(
      (result) => { if (!controller.signal.aborted) { setData(result); setLoading(false); } },
      (problem) => { if (!controller.signal.aborted) { setError(message(problem)); setLoading(false); } },
    );
    return () => controller.abort();
  }, [url, version, active]);
  return { data, error, loading, refresh };
}
