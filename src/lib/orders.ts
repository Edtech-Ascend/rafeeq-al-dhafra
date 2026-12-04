// Pure order rules, shared by server code and tests.

export type OrderStatus = "new" | "accepted" | "declined" | "done" | "noshow";

export const NEXT_STATUS: Record<OrderStatus, OrderStatus[]> = {
  new: ["accepted", "declined"],
  accepted: ["done", "noshow"],
  declined: [],
  done: [],
  noshow: [],
};

export function canMove(from: OrderStatus, to: OrderStatus): boolean {
  return NEXT_STATUS[from].includes(to);
}

export type CartLine = { productId: number; qty: number };
export type PricedProduct = { id: number; name: string; price_aed: number };

/**
 * Price an order on the server from the shop's own product list.
 * Unknown products, zero or silly quantities are rejected.
 */
export function priceOrder(lines: CartLine[], products: PricedProduct[]) {
  const byId = new Map(products.map((p) => [p.id, p]));
  const items: { productId: number; name: string; qty: number; price_aed: number }[] = [];
  const merged = new Map<number, number>();
  for (const l of lines) {
    if (!Number.isInteger(l.qty) || l.qty < 1 || l.qty > 99) return null;
    merged.set(l.productId, (merged.get(l.productId) ?? 0) + l.qty);
  }
  for (const [productId, qty] of merged) {
    const p = byId.get(productId);
    if (!p || qty > 99) return null;
    items.push({ productId, name: p.name, qty, price_aed: p.price_aed });
  }
  if (items.length === 0) return null;
  const total = items.reduce((s, i) => s + i.qty * i.price_aed, 0);
  return { items, total };
}
