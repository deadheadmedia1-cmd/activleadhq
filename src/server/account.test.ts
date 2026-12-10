import { describe, expect, it } from "vitest";
import { emailError, passwordError } from "@/server/passwords";
import { totpCode } from "@/server/totp";

describe("account rules", () => {
  it("requires a long password and a normal email", () => {
    expect(passwordError("short-password")).toMatch(/15/);
    expect(passwordError("correct horse battery")).toBeNull();
    expect(emailError("not-an-email")).toMatch(/email/i);
    expect(emailError("owner@example.com")).toBeNull();
  });

  it("matches the published authenticator test vector", () => {
    expect(totpCode("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", 59_000)).toBe("287082");
  });
});
