import { describe, test, expect } from "bun:test";
import { generateOrderCode } from "../../src/lib/order-code";

const ORDER_CODE_PATTERN = /^ORD-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/;

describe("generateOrderCode", () => {
  test("matches ORD- prefix and 8-char allowed alphabet across 200 samples", () => {
    for (let i = 0; i < 200; i++) {
      const code = generateOrderCode();
      expect(code).toMatch(ORDER_CODE_PATTERN);
      expect(code.slice(4)).not.toMatch(/[IO01]/);
    }
  });
});
