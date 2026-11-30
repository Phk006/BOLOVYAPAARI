import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/require-role";
import { logActivity } from "@/lib/activity";
import { inTransaction } from "@/lib/db";

export const runtime = "nodejs";

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = requireRole(request, ["shopkeeper"]);
  if (auth.response) return auth.response;
  const { id } = await context.params;
  const body = await request.json().catch(() => null) as { action?: string } | null;
  if (!body || !["accept", "reject"].includes(body.action ?? "")) return NextResponse.json({ error: "Choose accept or reject." }, { status: 400 });

  try {
    const updated = await inTransaction(async (client) => {
      const found = await client.query(
        `SELECT o.id, o.status, o.store_id FROM orders o JOIN stores s ON s.id = o.store_id
         WHERE o.id = $1 AND s.shopkeeper_id = $2 FOR UPDATE OF o`,
        [id, auth.session!.userId],
      );
      const order = found.rows[0];
      if (!order) throw new Error("Order not found for this shop.");
      if (order.status !== "pending") throw new Error("This order has already been processed.");
      if (body.action === "accept") {
        const items = await client.query("SELECT product_id, product_name, quantity FROM order_items WHERE order_id = $1", [id]);
        for (const item of items.rows) {
          const stock = await client.query(
            "UPDATE inventory SET quantity = quantity - $3, updated_at = now() WHERE store_id = $1 AND product_id = $2 AND quantity >= $3 RETURNING quantity",
            [order.store_id, item.product_id, item.quantity],
          );
          if (!stock.rowCount) throw new Error(`${item.product_name} no longer has enough stock. The order was not accepted.`);
        }
      }
      const status = body.action === "accept" ? "accepted" : "rejected";
      const saved = await client.query("UPDATE orders SET status = $2, updated_at = now() WHERE id = $1 RETURNING id, status", [id, status]);
      await logActivity(client, auth.session!.userId, "order", id, body.action === "accept" ? "Sri Lakshmi Stores accepted a customer order." : "Sri Lakshmi Stores declined a customer order.");
      return saved.rows[0];
    });
    return NextResponse.json({ order: updated });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not update the order.";
    const status = message.includes("not found") ? 404 : message.includes("already") || message.includes("stock") ? 409 : 503;
    return NextResponse.json({ error: message }, { status });
  }
}
