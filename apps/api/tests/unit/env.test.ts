import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { envFromProcess } from "../../src/env";

const REQUIRED_ENV: Record<string, string> = {
  ADMIN_PASSWORD: "admin-secret",
  ADMIN_SESSION_SECRET: "session-secret",
  BANK_NAME: "BCA",
  BANK_ACCOUNT_NUMBER: "1234567890",
  BANK_ACCOUNT_HOLDER: "PT Maranatha",
  S3_BUCKET: "maranatha-bucket",
  S3_PUBLIC_BASE_URL: "http://localhost:9000/maranatha-bucket",
  S3_ACCESS_KEY_ID: "minioadmin",
  S3_SECRET_ACCESS_KEY: "minioadmin",
};

let snapshot: NodeJS.ProcessEnv;

beforeEach(() => {
  snapshot = { ...process.env };
  for (const key of Object.keys(REQUIRED_ENV)) {
    process.env[key] = REQUIRED_ENV[key];
  }
  delete process.env.SHIPPING_FLAT_FEE;
  delete process.env.S3_REGION;
  delete process.env.S3_ENDPOINT;
});

afterEach(() => {
  process.env = snapshot;
});

describe("envFromProcess", () => {
  test("returns valid Env object with defaults when required vars are present", () => {
    const parsed = envFromProcess();
    expect(parsed).toEqual({
      adminPassword: "admin-secret",
      adminSessionSecret: "session-secret",
      shippingFlatFee: 0,
      bankName: "BCA",
      bankAccountNumber: "1234567890",
      bankAccountHolder: "PT Maranatha",
      s3Bucket: "maranatha-bucket",
      s3Region: "us-east-1",
      s3Endpoint: undefined,
      s3PublicBaseUrl: "http://localhost:9000/maranatha-bucket",
      awsAccessKeyId: "minioadmin",
      awsSecretAccessKey: "minioadmin",
    });
  });

  test("parses optional env vars when provided", () => {
    process.env.SHIPPING_FLAT_FEE = "15000";
    process.env.S3_REGION = "ap-southeast-1";
    process.env.S3_ENDPOINT = "http://localhost:9000";

    const parsed = envFromProcess();
    expect(parsed.shippingFlatFee).toBe(15000);
    expect(parsed.s3Region).toBe("ap-southeast-1");
    expect(parsed.s3Endpoint).toBe("http://localhost:9000");
  });

  test.each(Object.keys(REQUIRED_ENV))("throws when %s is missing", (missingKey) => {
    delete process.env[missingKey];
    expect(() => envFromProcess()).toThrow(`env ${missingKey} is required`);
  });
});
