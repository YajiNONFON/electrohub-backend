import type { CostRow, SoldOrder } from "./report.types.js";

/** Weighted average cost per unit: goods plus expenses, divided by the quantity bought. */
export function averageCosts(purchases: CostRow[]) {
  const totals = new Map<string, { quantity: number; spent: number }>();
  for (const p of purchases) {
    const t = totals.get(p.productId) ?? { quantity: 0, spent: 0 };
    t.quantity += p.quantity;
    t.spent += p.quantity * p.unitPrice + p.transport + p.customs + p.other;
    totals.set(p.productId, t);
  }
  return new Map([...totals].map(([id, t]) => [id, t.spent / t.quantity]));
}

/** Sales exclude delivery fees; an order discount is shared between its lines. */
export function marginReport(orders: SoldOrder[], purchases: CostRow[]) {
  const costs = averageCosts(purchases);
  const rows = new Map<string, { productId: string; name: string; quantity: number; revenue: number; cost: number; costKnown: boolean }>();
  for (const order of orders) {
    const gross = order.items.reduce((n, i) => n + i.unitPrice * i.quantity, 0);
    for (const item of order.items) {
      const row = rows.get(item.productId) ?? { productId: item.productId, name: item.name, quantity: 0, revenue: 0, cost: 0, costKnown: true };
      const line = item.unitPrice * item.quantity;
      const unit = item.unitCost ?? costs.get(item.productId);
      row.quantity += item.quantity;
      row.revenue += line - (gross ? (order.discount * line) / gross : 0);
      if (unit === undefined) row.costKnown = false;
      else row.cost += unit * item.quantity;
      rows.set(item.productId, row);
    }
  }
  const products = [...rows.values()]
    .map((r) => {
      const gain = r.costKnown ? Math.round(r.revenue - r.cost) : null;
      return { ...r, revenue: Math.round(r.revenue), cost: r.costKnown ? Math.round(r.cost) : null, gain, margin: gain === null || !r.revenue ? null : gain / r.revenue };
    })
    .sort((a, b) => b.revenue - a.revenue);

  // Products without a known cost are left out of the gain and the margin.
  const known = products.filter((p) => p.gain !== null);
  const sum = (list: typeof products, key: "quantity" | "revenue" | "cost" | "gain") => list.reduce((n, p) => n + (p[key] ?? 0), 0);
  const knownRevenue = sum(known, "revenue");
  const totals = { quantity: sum(products, "quantity"), revenue: sum(products, "revenue"), cost: sum(known, "cost"), gain: sum(known, "gain"), margin: knownRevenue ? sum(known, "gain") / knownRevenue : null, productsWithoutCost: products.length - known.length };
  return { totals, products };
}

/** UTC instant at which a calendar day starts in the store time zone. */
export function startOfDay(day: string, timeZone: string) {
  const utc = new Date(`${day}T00:00:00Z`);
  const name = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "longOffset" }).formatToParts(utc).find((p) => p.type === "timeZoneName")!.value;
  const match = name.match(/GMT([+-])(\d{2}):(\d{2})/);
  const minutes = match ? (match[1] === "-" ? -1 : 1) * (Number(match[2]) * 60 + Number(match[3])) : 0;
  return new Date(utc.getTime() - minutes * 60_000);
}

export function toCsv(rows: (string | number)[][]) {
  // A leading =, +, - or @ would be run as a formula by spreadsheets.
  const cell = (v: string | number) => {
    const s = String(v);
    return `"${(typeof v === "string" && /^[=+\-@]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`;
  };
  return "\ufeff" + rows.map((r) => r.map(cell).join(";")).join("\n");
}
