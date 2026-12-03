import { describe, test, expect } from "bun:test";
import { Hono } from "hono";
import { memberToken, memberIdFromCookie, MEMBER_COOKIE } from "../../src/lib/member-session";
import type { Env } from "../../src/env";

const env: Env = {
  adminPassword: "secret",
  adminSessionSecret: "member-hmac-secret",
  shippingFlatFee: 10000,
  bankName: "BCA",
  bankAccountNumber: "1234567890",
  bankAccountHolder: "Maranatha",
  s3Bucket: "bucket",
  s3Region: "us-east-1",
  s3PublicBaseUrl: "http://localhost:9000/bucket",
  awsAccessKeyId: "key",
  awsSecretAccessKey: "secret",
};

describe("memberToken", () => {
  test("is consistent for same secret and member id", () => {
    expect(memberToken("s1", 42)).toBe(memberToken("s1", 42));
  });

  test("differs for different member id or secret", () => {
    expect(memberToken("s1", 1)).not.toBe(memberToken("s1", 2));
    expect(memberToken("s1", 1)).not.toBe(memberToken("s2", 1));
  });
});

describe("memberIdFromCookie", () => {
  const app = new Hono().get("/whoami", (c) => {
    return c.json({ memberId: memberIdFromCookie(c, env) });
  });

  test("returns member id for valid cookie", async () => {
    const token = memberToken(env.adminSessionSecret, 17);
    const res = await app.request("/whoami", {
      headers: { cookie: `${MEMBER_COOKIE}=${token}` },
    });
    expect(await res.json()).toEqual({ memberId: 17 });
  });

  test("returns null when cookie is missing", async () => {
    const res = await app.request("/whoami");
    expect(await res.json()).toEqual({ memberId: null });
  });

  test("returns null when cookie token is invalid or signed with another secret", async () => {
    const wrongToken = memberToken("other-secret", 17);
    const res1 = await app.request("/whoami", {
      headers: { cookie: `${MEMBER_COOKIE}=${wrongToken}` },
    });
    expect(await res1.json()).toEqual({ memberId: null });

    const res2 = await app.request("/whoami", {
      headers: { cookie: `${MEMBER_COOKIE}=not-a-valid-token` },
    });
    expect(await res2.json()).toEqual({ memberId: null });
  });
});
