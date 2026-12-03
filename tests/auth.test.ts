import { describe, expect, it } from "vitest";
import { classifyAuthError, passwordProblems, safeNextPath } from "../src/features/auth/auth-errors";

describe("authentication error messages", () => {
  it("distinguishes common server, rate and connection failures without exposing raw errors", () => {
    expect(classifyAuthError({ code: "invalid_credentials" })).toBe("invalid_credentials");
    expect(classifyAuthError({ message: "Invalid login credentials" })).toBe("invalid_credentials");
    expect(classifyAuthError({ code: "email_not_confirmed" })).toBe("email_not_confirmed");
    expect(classifyAuthError({ status: 429 })).toBe("rate_limited");
    expect(classifyAuthError({ name: "TypeError", message: "Failed to fetch" })).toBe("network");
    expect(classifyAuthError({ code: "profile_unavailable" })).toBe("profile_unavailable");
    expect(classifyAuthError(new Error("Something unrecognised"))).toBe("unknown");
  });
});

describe("auth link destination", () => {
  it("keeps only paths on this site", () => {
    expect(safeNextPath("/app/meetings?tab=upcoming")).toBe("/app/meetings?tab=upcoming");
    for (const value of ["//evil.com", "https://evil.com", "/\\evil.com", "/app\r\nHost: evil.com", "javascript:alert(1)"]) {
      expect(safeNextPath(value)).toBe("/app");
    }
  });
});

describe("password guidance", () => {
  it("requires enough characters and no outer whitespace", () => {
    expect(passwordProblems("short")).toContain("length");
    expect(passwordProblems(" validpass ")).toContain("spaces");
    expect(passwordProblems("validpass")).toEqual([]);
  });
});
