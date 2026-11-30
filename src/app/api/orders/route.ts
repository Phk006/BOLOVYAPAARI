import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/require-role";
import { logActivity } from "@/lib/activity";
import { inTransaction } from "@/lib/db";

export const runtime = "nodejs";

type OrderRequest = {
  requestId?: string;
  fulfillment?: "pickup" | "delivery";
  items?: Array<{ productId?: string; quantity?: number }>;
};

export async function POST(request: NextRequest) {
  const auth = requireRole(request, ["customer"]);
  if (auth.response) return auth.response;
  const body = await request.json().catch(() => null) as OrderRequest | null;
  if (!body || !body.requestId || !/^[0-9a-f-]{36}$/i.test(body.requestId)) return NextResponse.json({ error: "A valid request ID is required." }, { status: 400 });
  if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 20) return NextResponse.json({ error: "Add at least one item to the order." }, { status: 400 });

  const quantities = new Map<string, number>();
  for (const item of body.items) {
    if (typeof item.productId !== "string" || !Number.isInteger(item.quantity) || item.quantity! < 1 || item.quantity! > 99) {
      return NextResponse.json({ error: "Each item needs a catalogue product and a quantity from 1 to 99." }, { status: 400 });
    }
    quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity!);
  }

  try {
    const result = await inTransaction(async (client) => {
      const store = await client.query("SELECT id, name FROM stores ORDER BY name LIMIT 1");
      if (!store.rows[0]) throw new Error("No demo store is available.");
      const storeId = store.rows[0].id as string;
      const products = await client.query(
        `SELECT p.id, p.name, p.unit, p.retail_price, i.quantity AS available
         FROM products p JOIN inventory i ON i.product_id = p.id AND i.store_id = $1
         WHERE p.id = ANY($2::text[]) FOR UPDATE OF i`,
        [storeId, [...quantities.keys()]],
      );
      if (products.rowCount !== quantities.size) throw new Error("One or more products are not in the store catalogue.");
      for (const product of products.rows) {
        const wanted = quantities.get(product.id)!;
        if (wanted > Number(product.available)) throw new Error(`${product.name} has only ${product.available} ${product.unit}(s) available.`);
      }
      const total = products.rows.reduce((sum, product) => sum + Number(product.retail_price) * quantities.get(product.id)!, 0);
      const order = await client.query(
        `INSERT INTO orders (request_id, customer_id, store_id, status, fulfillment, total_amount)
         VALUES ($1, $2, $3, 'pending', $4, $5) RETURNING id, status, total_amount, created_at`,
        [body.requestId, auth.session!.userId, storeId, body.fulfillment === "delivery" ? "delivery" : "pickup", total],
      );
      for (const product of products.rows) {
        await client.query(
          "INSERT INTO order_items (order_id, product_id, product_name, quantity, unit, unit_price) VALUES ($1, $2, $3, $4, $5, $6)",
          [order.rows[0].id, product.id, product.name, quantities.get(product.id), product.unit, product.retail_price],
        );
      }
      await logActivity(client, auth.session!.userId, "order", order.rows[0].id, `A new grocery order was sent to ${store.rows[0].name}.`);
      return { ...order.rows[0], items: products.rows.map((product) => ({ productId: product.id, name: product.name, quantity: quantities.get(product.id), unit: product.unit, unitPrice: product.retail_price })) };
    });
    return NextResponse.json({ order: result }, { status: 201 });
  } catch (error) {
    if ((error as { code?: string }).code === "23505") {
      const duplicate = await import("@/lib/db").then(({ getPool }) => getPool().query("SELECT id, status, total_amount, created_at FROM orders WHERE request_id = $1", [body.requestId]));
      if (duplicate.rows[0]) return NextResponse.json({ order: duplicate.rows[0], duplicate: true }, { status: 200 });
    }
    const message = error instanceof Error ? error.message : "Could not create the order.";
    const status = message.includes("available") || message.includes("catalogue") ? 409 : 503;
    return NextResponse.json({ error: message }, { status });
  }
}
