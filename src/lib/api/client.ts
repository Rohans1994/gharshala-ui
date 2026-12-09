/**
 * Thin HTTP client for gharshala-backend.
 *
 * - Prefixes every path with `appConfig.apiBaseUrl` (e.g. `/api/v1`).
 * - Attaches `Authorization: Bearer <token>` for the requested role (or an explicit token).
 * - Unwraps the success envelope `{ data }` and throws `ApiError` for `{ error }` responses.
 * - On 401 for an authenticated call, clears that role's token and fires `gharshala:auth-expired`.
 *
 * Usage:
 *   const kids = await api.get<ChildProfile[]>('/parents/me/kids', { auth: 'parent' });
 *   await api.post('/tutors/me/bookings/123/status', { status: 'Confirmed' }, { auth: 'tutor' });
 */
import { appConfig } from '../../config/env.ts';
import { notifyAuthExpired, tokenStore, type AuthRole } from './tokenStore.ts';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;
  /** Full `error` object from the response (includes extra fields such as `retryAfterSeconds`). */
  readonly body: Record<string, unknown>;

  constructor(status: number, code: string, message: string, body: Record<string, unknown> = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = body.details;
    this.body = body;
  }
}

export type AuthOption = AuthRole | { token: string } | false;

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** JSON-serialisable body, or a Blob/File/ArrayBuffer sent as-is. */
  body?: unknown;
  query?: Record<string, string | number | boolean | null | undefined>;
  /** Which role's token to send. `false`/omitted = public endpoint. */
  auth?: AuthOption;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  /** `json` (default) unwraps `{ data }`; `blob` returns the raw Response for binary downloads. */
  responseType?: 'json' | 'raw';
  timeoutMs?: number;
}

function buildUrl(path: string, query?: RequestOptions['query']): string {
  const url = `${appConfig.apiBaseUrl}${path.startsWith('/') ? path : `/${path}`}`;
  if (!query) return url;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${url}?${qs}` : url;
}

function resolveToken(auth: AuthOption | undefined): { token: string | null; role: AuthRole | null } {
  if (!auth) return { token: null, role: null };
  if (typeof auth === 'object') return { token: auth.token, role: null };
  return { token: tokenStore.get(auth), role: auth };
}

function isBinaryBody(body: unknown): body is Blob | ArrayBuffer | ArrayBufferView {
  return (
    (typeof Blob !== 'undefined' && body instanceof Blob) ||
    body instanceof ArrayBuffer ||
    ArrayBuffer.isView(body)
  );
}

async function parseErrorBody(res: Response): Promise<Record<string, unknown>> {
  try {
    const json = (await res.json()) as { error?: Record<string, unknown> };
    return json?.error ?? {};
  } catch {
    return {};
  }
}

export async function apiRequest<T = unknown>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, query, auth, signal, responseType = 'json' } = options;
  const { token, role } = resolveToken(auth);

  if (auth && !token) {
    throw new ApiError(401, 'UNAUTHORIZED', 'You are not signed in. Please sign in and try again.');
  }

  const headers: Record<string, string> = { Accept: 'application/json', ...options.headers };
  if (token) headers.Authorization = `Bearer ${token}`;

  let payload: BodyInit | undefined;
  if (body !== undefined && body !== null) {
    if (isBinaryBody(body)) {
      payload = body as BodyInit;
      if (!headers['Content-Type'] && typeof Blob !== 'undefined' && body instanceof Blob && body.type) {
        headers['Content-Type'] = body.type;
      }
    } else {
      payload = JSON.stringify(body);
      headers['Content-Type'] = 'application/json';
    }
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? appConfig.apiTimeoutMs);
  signal?.addEventListener('abort', () => controller.abort(), { once: true });

  let res: Response;
  try {
    res = await fetch(buildUrl(path, query), { method, headers, body: payload, signal: controller.signal });
  } catch (err) {
    const aborted = (err as Error)?.name === 'AbortError';
    throw new ApiError(
      0,
      aborted ? 'TIMEOUT' : 'NETWORK_ERROR',
      aborted
        ? 'The server took too long to respond. Please try again.'
        : 'Unable to reach the GharShalaHub server. Please check your connection and try again.'
    );
  } finally {
    clearTimeout(timeout);
  }

  if (!res.ok) {
    const errorBody = await parseErrorBody(res);
    if (res.status === 401 && role) notifyAuthExpired(role);
    throw new ApiError(
      res.status,
      String(errorBody.code || 'HTTP_ERROR'),
      String(
        errorBody.message ||
          (res.status >= 500
            ? 'Something went wrong on our side. Please try again in a moment.'
            : 'We could not complete that request. Please try again.')
      ),
      errorBody
    );
  }

  if (responseType === 'raw') return res as unknown as T;
  if (res.status === 204) return undefined as T;

  const json = (await res.json().catch(() => ({}))) as { data?: T };
  return json.data as T;
}

type BodylessOptions = Omit<RequestOptions, 'method' | 'body'>;

export const api = {
  get: <T>(path: string, options?: BodylessOptions) => apiRequest<T>(path, { ...options, method: 'GET' }),
  post: <T>(path: string, body?: unknown, options?: BodylessOptions) =>
    apiRequest<T>(path, { ...options, method: 'POST', body }),
  put: <T>(path: string, body?: unknown, options?: BodylessOptions) =>
    apiRequest<T>(path, { ...options, method: 'PUT', body }),
  patch: <T>(path: string, body?: unknown, options?: BodylessOptions) =>
    apiRequest<T>(path, { ...options, method: 'PATCH', body }),
  delete: <T>(path: string, options?: BodylessOptions & { body?: unknown }) =>
    apiRequest<T>(path, { ...options, method: 'DELETE' }),
};

/** Extracts a user-facing message from any thrown value. */
export function getErrorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (err instanceof ApiError) return err.message || fallback;
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}
