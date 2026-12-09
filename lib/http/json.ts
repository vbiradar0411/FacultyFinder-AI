export type JsonObject = Record<string, unknown>;

export type ApiResponse<T> =
  | { data: T; error: null }
  | { data: null; error: { code: string; message: string } };

export type JsonBodyResult =
  | { ok: true; body: JsonObject }
  | { ok: false; response: Response };

export function apiSuccess<T>(data: T, status = 200) {
  return Response.json({ data, error: null } satisfies ApiResponse<T>, { status });
}

export function apiError(message: string, status: number, code = "request_error") {
  return Response.json(
    { data: null, error: { code, message } } satisfies ApiResponse<never>,
    { status }
  );
}

export async function readJsonObject(request: Request): Promise<JsonBodyResult> {
  let value: unknown;

  try {
    value = await request.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      return {
        ok: false,
        response: apiError("Request body must be valid JSON.", 400, "invalid_json"),
      };
    }

    throw error;
  }

  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return {
      ok: false,
      response: apiError("Request body must be a JSON object.", 400, "invalid_body"),
    };
  }

  return { ok: true, body: value as JsonObject };
}

export function isUuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value
    )
  );
}

export function databaseErrorResponse(error: { code?: string }) {
  if (error.code === "23505") {
    return apiError("A record with those values already exists.", 409, "conflict");
  }

  if (error.code?.startsWith("22") || error.code?.startsWith("23")) {
    return apiError(
      "The submitted data violates a database constraint.",
      400,
      "constraint_violation"
    );
  }

  return apiError("The database request failed.", 500, "database_error");
}

export function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}
