import { useEffect, useState } from "react";

export type User = {
  id: string; email: string; name: string | null;
  avatar?: number | null; theme?: "light" | "dark" | null; game?: string | null; createdAt?: string;
};
export type Session = { user: User; accessToken: string; refreshToken: string };
export type AuthRequest = <T>(path: string, options?: RequestInit) => Promise<T>;

export async function api<T>(path: string, options: RequestInit = {}, token?: string): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  let response: Response;
  try { response = await fetch(`/api${path}`, { ...options, headers }); }
  catch { throw new ApiError(0, "Sem conexão com o servidor. Confira a internet e tente de novo."); }
  if (response.status === 204) return undefined as T;
  // A proxy or a sleeping server can answer with HTML; never surface the browser's English parse error.
  const result = await response.json().catch(() => null);
  if (result === null) throw new ApiError(response.status, response.status >= 500
    ? "O servidor está indisponível no momento. Tente de novo em instantes." : "Resposta inesperada do servidor.");
  if (!response.ok) throw new ApiError(response.status, result.error ?? "A operação falhou.");
  return result as T;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export const mutation = (method: string, data?: unknown): RequestInit => ({
  method, body: data === undefined ? undefined : JSON.stringify(data),
});

export function storedSession(): Session | null {
  try { return JSON.parse(sessionStorage.getItem("pokenav-session") ?? "null"); }
  catch { return null; }
}

export function persistSession(session: Session | null) {
  if (session) sessionStorage.setItem("pokenav-session", JSON.stringify(session));
  else sessionStorage.removeItem("pokenav-session");
}

export function useResource<T>(path: string | null, request: AuthRequest = api, revision = 0) {
  const [state, setState] = useState<{ path: string | null; data?: T; error?: string }>({ path: null });
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    setState({ path });
    request<T>(path, { signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setState({ path, data }); })
      .catch((error) => { if (!controller.signal.aborted) setState({ path, error: error.message }); });
    return () => controller.abort();
  }, [path, request, revision]);
  return state.path === path ? state : { path };
}

