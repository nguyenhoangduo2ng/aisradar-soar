export type ApiBody = Record<string, unknown> | null;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function fetchApiPayload(
  path: string,
  init?: RequestInit,
): Promise<{ response: Response; payload: unknown }> {
  const response = await fetch(path, {
    ...init,
    credentials: "include",
    cache: "no-store",
  });

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch (error) {
    if (!(error instanceof SyntaxError)) {
      throw error;
    }
  }

  return { response, payload };
}

export async function fetchApi(
  path: string,
  init?: RequestInit,
): Promise<{ response: Response; body: ApiBody }> {
  const { response, payload } = await fetchApiPayload(path, init);
  const body = isRecord(payload) ? payload : null;

  return { response, body };
}

export function requiresLogin(response: Response, body: ApiBody): boolean {
  return response.status === 401 || body?.success !== true;
}

export function getApiMessage(body: ApiBody): string | null {
  if (!body) {
    return null;
  }

  for (const key of ["message", "error", "reason"]) {
    const value = body[key];
    if (typeof value === "string" && value.trim()) {
      return value.trim().slice(0, 400);
    }
  }

  return null;
}
