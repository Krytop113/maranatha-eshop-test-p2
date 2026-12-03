import { describe, test, expect } from "bun:test";
import { adminToken, adminPasswordMatches } from "../../src/lib/auth";

describe("adminToken", () => {
  test("is deterministic for the same secret", () => {
    expect(adminToken("secret-1")).toBe(adminToken("secret-1"));
  });

  test("differs for different secrets", () => {
    expect(adminToken("secret-1")).not.toBe(adminToken("secret-2"));
  });
});

describe("adminPasswordMatches", () => {
  test("returns true when input matches expected", () => {
    expect(adminPasswordMatches("admin123", "admin123")).toBe(true);
  });

  test("returns false when same length but different characters", () => {
    expect(adminPasswordMatches("admin124", "admin123")).toBe(false);
  });

  test("returns false on length mismatch without throwing", () => {
    expect(adminPasswordMatches("short", "much-longer-password")).toBe(false);
    expect(adminPasswordMatches("much-longer-password", "short")).toBe(false);
    expect(adminPasswordMatches("", "admin123")).toBe(false);
  });
});
