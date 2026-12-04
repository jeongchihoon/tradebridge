export type ErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION"
  | "INVALID_TRANSITION"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "NOT_CONFIGURED"
  | "DEMO_MODE_CLIENT_STORE"
  | "UPSTREAM"
  | "VERIFICATION_REQUIRED"
  | "INTERNAL";

const STATUS: Record<ErrorCode, number> = {
  UNAUTHENTICATED: 401, FORBIDDEN: 403, NOT_FOUND: 404, VALIDATION: 400, INVALID_TRANSITION: 409,
  CONFLICT: 409, RATE_LIMITED: 429, NOT_CONFIGURED: 503, DEMO_MODE_CLIENT_STORE: 400, UPSTREAM: 502, INTERNAL: 500, VERIFICATION_REQUIRED: 403,
};

export class AppError extends Error {
  constructor(public code: ErrorCode, message: string, public details?: unknown) {
    super(message);
    this.name = "AppError";
  }
  get status() { return STATUS[this.code]; }
}

/** Uniform error body for every API route: { error: { code, message, details? } } */
export interface ApiErrorBody { error: { code: ErrorCode; message: string; details?: unknown } }

export function toErrorBody(e: unknown): { status: number; body: ApiErrorBody } {
  if (e instanceof AppError) return { status: e.status, body: { error: { code: e.code, message: e.message, details: e.details } } };
  // Never leak internals or secrets in error messages.
  return { status: 500, body: { error: { code: "INTERNAL", message: "Unexpected server error" } } };
}

export const assert: (cond: unknown, code: ErrorCode, msg: string) => asserts cond = (cond, code, msg) => {
  if (!cond) throw new AppError(code, msg);
};
