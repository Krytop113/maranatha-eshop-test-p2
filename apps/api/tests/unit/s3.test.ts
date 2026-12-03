import { describe, test, expect, mock } from "bun:test";
import type { Env } from "../../src/env";

let capturedKey = "";

mock.module("@aws-sdk/s3-presigned-post", () => ({
  createPresignedPost: async (_client: unknown, params: { Key: string }) => {
    capturedKey = params.Key;
    return {
      url: "http://localhost:9000/maranatha",
      fields: { key: params.Key, "Content-Type": "image/png" },
    };
  },
}));

const { createS3Presigner } = await import("../../src/lib/s3");

const env: Env = {
  adminPassword: "secret",
  adminSessionSecret: "test-secret",
  shippingFlatFee: 10000,
  bankName: "BCA",
  bankAccountNumber: "1234567890",
  bankAccountHolder: "Maranatha",
  s3Bucket: "maranatha",
  s3Region: "us-east-1",
  s3Endpoint: "http://localhost:9000",
  s3PublicBaseUrl: "http://localhost:9000/maranatha",
  awsAccessKeyId: "test-key",
  awsSecretAccessKey: "test-secret",
};

describe("createS3Presigner", () => {
  test("rejects non-image content types with INVALID_CONTENT_TYPE", async () => {
    const presigner = createS3Presigner(env);
    await expect(
      presigner.createPresignedUpload({ filename: "doc.pdf", contentType: "application/pdf" })
    ).rejects.toThrow("INVALID_CONTENT_TYPE");
    await expect(
      presigner.createPresignedUpload({ filename: "page.html", contentType: "text/html" })
    ).rejects.toThrow("INVALID_CONTENT_TYPE");
  });

  test("generates products/<uuid>-<filename> key for allowed image types", async () => {
    const presigner = createS3Presigner(env);
    const result = await presigner.createPresignedUpload({
      filename: "kaos.png",
      contentType: "image/png",
    });

    expect(capturedKey).toMatch(
      /^products\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-kaos\.png$/i
    );
    expect(result.uploadUrl).toBe("http://localhost:9000/maranatha");
    expect(result.publicUrl).toBe(`${env.s3PublicBaseUrl}/${capturedKey}`);
  });
});
