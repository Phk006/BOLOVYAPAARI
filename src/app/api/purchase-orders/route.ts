import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/require-role";
import { logActivity } from "@/lib/activity";
import { inTransaction } from "@/lib/db";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const auth = requireRole(request, ["shopkeeper"]);
  if (auth.response) return auth.response;
  const body = await request.json().catch(() => null) as { productId?: string; quantity?: number } | null;
  if (!body || typeof body.productId !== "string" || !Number.isInteger(body.quantity) || body.quantity! < 1 || body.quantity! > 1000) {
    return NextResponse.json({ error: "Choose a product and a quantity from 1 to 1,000." }, { status: 400 });
  }
  try {
    const purchaseOrder = await inTransaction(async (client) => {
      const store = await client.query("SELECT id FROM stores WHERE shopkeeper_id = $1", [auth.session!.userId]);
      const distributor = await client.query("SELECT id FROM distributors ORDER BY name LIMIT 1");
      if (!store.rows[0] || !distributor.rows[0]) throw new Error("The demo store or distributor is not configured.");
      const product = await client.query("SELECT name FROM products WHERE id = $1", [body.productId]);
      if (!product.rows[0]) throw new Error("Product not found in the supplier catalogue.");
      const result = await client.query(
        `INSERT INTO purchase_orders (shopkeeper_id, store_id, distributor_id, product_id, requested_quantity)
         VALUES ($1, $2, $3, $4, $5) RETURNING id, requested_quantity, status, created_at`,
        [auth.session!.userId, store.rows[0].id, distributor.rows[0].id, body.productId, body.quantity],
      );
      await logActivity(client, auth.session!.userId, "purchase_order", result.rows[0].id, `A replenishment request for ${body.quantity} ${product.rows[0].name} was sent to the distributor.`);
      return result.rows[0];
    });
    return NextResponse.json({ purchaseOrder }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not create the purchase order.";
    return NextResponse.json({ error: message }, { status: message.includes("not found") ? 404 : 503 });
  }
}
