// HTTP HELPERS — small functions shared by every module.

/** Thrown anywhere in a handler; the app turns it into a JSON error response. */
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: Record<string, string>,
  ) {
    super(message);
  }
}

export function json(data: unknown, status = 200, headers?: Record<string, string>) {
  return Response.json(data, { status, headers });
}

/** Reads the JSON body as an object, or throws a 400. */
export async function readBody(req: Request): Promise<Record<string, unknown>> {
  let body: unknown;

  try {
    body = await req.json();
  } catch {
    throw new HttpError(400, "Le corps de la requête n'est pas un JSON valide.");
  }

  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new HttpError(400, "Le corps de la requête doit être un objet JSON.");
  }

  return body as Record<string, unknown>;
}

/** Trimmed string from a body field, or "" when missing or not a string. */
export function text(value: unknown, maxLength = 200) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

/** Path parameter that must be a positive integer (an id). */
export function idParam(value: string | undefined) {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(404, "Ressource introuvable.");
  return id;
}

// PAGINATION — every list answers { items, total, page, limit, pages }.

export function pagination(url: URL, defaultLimit = 20, maxLimit = 100) {
  const page = Math.max(1, Math.floor(Number(url.searchParams.get("page")) || 1));
  const asked = Math.floor(Number(url.searchParams.get("limit")) || defaultLimit);
  const limit = Math.min(Math.max(1, asked), maxLimit);

  return { page, limit, offset: (page - 1) * limit };
}

export function paginated<T>(items: T[], total: number, page: number, limit: number) {
  return { items, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
}

/** Turns a user search into a safe LIKE pattern ("50%" must not match everything). */
export function likePattern(search: string) {
  return `%${search.replace(/[\\%_]/g, "\\$&")}%`;
}
