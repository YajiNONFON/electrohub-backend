export interface OverviewOrder {
  createdAt: Date; discount: number; source: "SITE" | "DASHBOARD"; channel: string | null; customerId: string; customerName: string;
  items: { productId: string; name: string; category: string; unitPrice: number; quantity: number }[];
}

/** Sales exclude delivery fees and are net of discounts, like the margin report. */
export function summarize(orders: OverviewOrder[], year: number, timeZone: string, now = new Date()) {
  const format = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit" });
  const months = Array.from({ length: 12 }, () => ({}) as Record<string, number>);
  const categories: Record<string, number> = {};
  const products = new Map<string, { name: string; quantity: number; revenue: number }>();
  const customers = new Map<string, { name: string; orders: number; spent: number }>();
  const sources: Record<string, { orders: number; revenue: number }> = {};
  let revenue = 0, count = 0, week = 0, previousWeek = 0;

  for (const order of orders) {
    const gross = order.items.reduce((n, i) => n + i.unitPrice * i.quantity, 0);
    const net = gross - order.discount;
    const age = (now.getTime() - order.createdAt.getTime()) / 86_400_000;
    if (age < 7) week += net;
    else if (age < 14) previousWeek += net;

    const [y, month] = format.format(order.createdAt).split("-").map(Number);
    if (y !== year) continue;
    revenue += net;
    count += 1;
    for (const item of order.items) {
      const value = gross ? (item.unitPrice * item.quantity * net) / gross : 0;
      const slot = months[month! - 1]!;
      slot[item.category] = (slot[item.category] ?? 0) + Math.round(value);
      categories[item.category] = (categories[item.category] ?? 0) + item.quantity;
      const product = products.get(item.productId) ?? { name: item.name, quantity: 0, revenue: 0 };
      product.quantity += item.quantity;
      product.revenue += Math.round(value);
      products.set(item.productId, product);
    }
    const customer = customers.get(order.customerId) ?? { name: order.customerName, orders: 0, spent: 0 };
    customer.orders += 1;
    customer.spent += net;
    customers.set(order.customerId, customer);
    const key = order.source === "SITE" ? "Website" : (order.channel ?? "Store");
    const source = (sources[key] ??= { orders: 0, revenue: 0 });
    source.orders += 1;
    source.revenue += net;
  }

  return {
    revenue, orders: count,
    weekGrowth: previousWeek ? (week - previousWeek) / previousWeek : null,
    months, categories, sources,
    topProducts: [...products.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 4),
    topCustomers: [...customers.values()].sort((a, b) => b.spent - a.spent).slice(0, 4),
  };
}
