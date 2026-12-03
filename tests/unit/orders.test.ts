import { describe, expect, it } from "vitest";
import { canMove, priceOrder } from "@/lib/orders";

const products = [
  { id: 1, name: "Dates", price_aed: 35 },
  { id: 2, name: "Syrup", price_aed: 25 },
];

describe("priceOrder", () => {
  it("prices from the shop's list, not from the client", () => {
    expect(priceOrder([{ productId: 1, qty: 2 }, { productId: 2, qty: 1 }], products)?.total).toBe(95);
  });
  it("merges repeated lines", () => {
    const r = priceOrder([{ productId: 1, qty: 1 }, { productId: 1, qty: 2 }], products);
    expect(r?.items).toEqual([{ productId: 1, name: "Dates", qty: 3, price_aed: 35 }]);
  });
  it("rejects unknown products, bad quantities and empty orders", () => {
    expect(priceOrder([{ productId: 9, qty: 1 }], products)).toBeNull();
    expect(priceOrder([{ productId: 1, qty: 0 }], products)).toBeNull();
    expect(priceOrder([{ productId: 1, qty: 1.5 }], products)).toBeNull();
    expect(priceOrder([{ productId: 1, qty: 60 }, { productId: 1, qty: 60 }], products)).toBeNull();
    expect(priceOrder([], products)).toBeNull();
  });
});

describe("order status", () => {
  it("allows only forward moves", () => {
    expect(canMove("new", "accepted")).toBe(true);
    expect(canMove("new", "declined")).toBe(true);
    expect(canMove("accepted", "done")).toBe(true);
    expect(canMove("new", "done")).toBe(false);
    expect(canMove("declined", "accepted")).toBe(false);
    expect(canMove("done", "new")).toBe(false);
  });
});
