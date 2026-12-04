import { describe, test, expect } from "bun:test";
import { createOrderSchema } from "shared";

const VALID_INPUT = {
  customerName: "Budi Santoso",
  customerEmail: "budi@example.com",
  customerPhone: "08123456789",
  shippingAddress: "Jl. Surya Sumantri No. 65, Bandung",
  items: [{ productId: 1, qty: 2 }],
};

describe("createOrderSchema", () => {
  test("accepts valid order payload", () => {
    const res = createOrderSchema.safeParse(VALID_INPUT);
    expect(res.success).toBe(true);
  });

  test("rejects invalid email", () => {
    const res = createOrderSchema.safeParse({
      ...VALID_INPUT,
      customerEmail: "not-an-email",
    });
    expect(res.success).toBe(false);
  });

  test("rejects qty greater than 99", () => {
    const res = createOrderSchema.safeParse({
      ...VALID_INPUT,
      items: [{ productId: 1, qty: 100 }],
    });
    expect(res.success).toBe(false);
  });

  test("rejects shippingAddress shorter than 10 characters", () => {
    const res = createOrderSchema.safeParse({
      ...VALID_INPUT,
      shippingAddress: "Bandung",
    });
    expect(res.success).toBe(false);
  });

  test("strips client-supplied price fields", () => {
    const res = createOrderSchema.safeParse({
      ...VALID_INPUT,
      subtotal: 1,
      shippingFee: 0,
      total: 1,
      items: [{ productId: 1, qty: 2, unitPrice: 1, lineTotal: 2 }],
    });

    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data).not.toHaveProperty("subtotal");
      expect(res.data).not.toHaveProperty("shippingFee");
      expect(res.data).not.toHaveProperty("total");
      expect(res.data.items[0]).toEqual({ productId: 1, qty: 2 });
    }
  });
});
