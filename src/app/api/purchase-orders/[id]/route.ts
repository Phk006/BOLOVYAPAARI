import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/require-role";
import { logActivity } from "@/lib/activity";
import { inTransaction } from "@/lib/db";

export const runtime = "nodejs";

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = requireRole(request, ["shopkeeper", "distributor"]);
  if (auth.response) return auth.response;
  const { id } = await context.params;
  const body = await request.json().catch(() => null) as { action?: string; availableQuantity?: number } | null;
  const validActions = auth.session!.role === "distributor" ? ["confirm", "dispatch"] : ["approve_revision", "reject_revision", "receive"];
  if (!body || !validActions.includes(body.action ?? "")) return NextResponse.json({ error: "That action is not available for this role." }, { status: 400 });

  try {
    const purchaseOrder = await inTransaction(async (client) => {
      const found = await client.query(
        `SELECT po.*, i.quantity AS warehouse_quantity, p.name AS product_name
         FROM purchase_orders po JOIN distributors d ON d.id = po.distributor_id
         JOIN products p ON p.id = po.product_id
         LEFT JOIN inventory i ON i.distributor_id = po.distributor_id AND i.product_id = po.product_id
         WHERE po.id = $1 AND (($2 = 'distributor' AND d.owner_id = $3) OR ($2 = 'shopkeeper' AND po.shopkeeper_id = $3))
         FOR UPDATE OF po`,
        [id, auth.session!.role, auth.session!.userId],
      );
      const po = found.rows[0];
      if (!po) throw new Error("Purchase order not found for this account.");
      let message: string;

      if (auth.session!.role === "distributor" && body.action === "confirm") {
        if (po.status !== "pending") throw new Error("This purchase order is no longer pending.");
        const available = Number.isInteger(body.availableQuantity) ? Math.max(0, Math.min(body.availableQuantity!, Number(po.warehouse_quantity ?? 0))) : Number(po.warehouse_quantity ?? 0);
        if (available < 1) throw new Error("No units are available to offer.");
        if (available < Number(po.requested_quantity)) {
          await client.query("UPDATE purchase_orders SET proposed_quantity = $2, status = 'revision_pending', updated_at = now() WHERE id = $1", [id, available]);
          message = `The distributor proposed ${available} ${po.product_name}; the shopkeeper must approve the revised quantity.`;
        } else {
          await client.query("UPDATE purchase_orders SET status = 'confirmed', proposed_quantity = NULL, updated_at = now() WHERE id = $1", [id]);
          message = `The distributor confirmed ${po.requested_quantity} ${po.product_name}.`;
        }
      } else if (auth.session!.role === "shopkeeper" && body.action === "approve_revision") {
        if (po.status !== "revision_pending" || !po.proposed_quantity) throw new Error("There is no revised quantity waiting for approval.");
        await client.query("UPDATE purchase_orders SET requested_quantity = proposed_quantity, proposed_quantity = NULL, status = 'confirmed', updated_at = now() WHERE id = $1", [id]);
        message = `The shopkeeper approved the revised ${po.product_name} quantity.`;
      } else if (auth.session!.role === "shopkeeper" && body.action === "reject_revision") {
        if (po.status !== "revision_pending") throw new Error("There is no revised quantity waiting for approval.");
        await client.query("UPDATE purchase_orders SET proposed_quantity = NULL, status = 'rejected', updated_at = now() WHERE id = $1", [id]);
        message = `The shopkeeper declined the revised ${po.product_name} quantity.`;
      } else if (auth.session!.role === "distributor" && body.action === "dispatch") {
        if (po.status !== "confirmed") throw new Error("Only a confirmed purchase order can be dispatched.");
        const stock = await client.query(
          "UPDATE inventory SET quantity = quantity - $3, updated_at = now() WHERE distributor_id = $1 AND product_id = $2 AND quantity >= $3 RETURNING quantity",
          [po.distributor_id, po.product_id, po.requested_quantity],
        );
        if (!stock.rowCount) throw new Error("Warehouse stock changed and is no longer sufficient to dispatch this order.");
        const trackingCode = `BV-${randomBytes(3).toString("hex").toUpperCase()}`;
        await client.query("UPDATE purchase_orders SET status = 'dispatched', updated_at = now() WHERE id = $1", [id]);
        await client.query("INSERT INTO deliveries (purchase_order_id, tracking_code) VALUES ($1, $2)", [id, trackingCode]);
        message = `The distributor dispatched ${po.requested_quantity} ${po.product_name} (${trackingCode}).`;
      } else if (auth.session!.role === "shopkeeper" && body.action === "receive") {
        if (po.status !== "dispatched") throw new Error("Only a dispatched order can be received.");
        await client.query(
          `INSERT INTO inventory (store_id, product_id, quantity, low_stock_threshold)
           VALUES ($1, $2, $3, 10)
           ON CONFLICT (store_id, product_id) WHERE store_id IS NOT NULL
           DO UPDATE SET quantity = inventory.quantity + EXCLUDED.quantity, updated_at = now()`,
          [po.store_id, po.product_id, po.requested_quantity],
        );
        await client.query("UPDATE purchase_orders SET status = 'received', updated_at = now() WHERE id = $1", [id]);
        await client.query("UPDATE deliveries SET status = 'delivered', delivered_at = now() WHERE purchase_order_id = $1", [id]);
        message = `Sri Lakshmi Stores received ${po.requested_quantity} ${po.product_name}.`;
      } else {
        throw new Error("The purchase order status does not allow that action.");
      }

      await logActivity(client, auth.session!.userId, "purchase_order", id, message);
      const result = await client.query("SELECT id, requested_quantity, proposed_quantity, status, updated_at FROM purchase_orders WHERE id = $1", [id]);
      return result.rows[0];
    });
    return NextResponse.json({ purchaseOrder });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not update the purchase order.";
    const status = message.includes("not found") ? 404 : message.includes("status") || message.includes("waiting") || message.includes("pending") || message.includes("confirmed") || message.includes("stock") || message.includes("available") ? 409 : 503;
    return NextResponse.json({ error: message }, { status });
  }
}
