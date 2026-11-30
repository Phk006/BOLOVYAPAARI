import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/require-role";
import { getPool } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = requireRole(request, ["customer", "shopkeeper", "distributor"]);
  if (auth.response) return auth.response;
  const { session } = auth;

  try {
    const pool = getPool();
    const [storeResult, productsResult, inventoryResult, ordersResult, purchaseOrdersResult, activityResult, distributorResult] = await Promise.all([
      pool.query("SELECT id, name, area FROM stores ORDER BY name LIMIT 1"),
      pool.query("SELECT id, name, category, unit, aliases, retail_price, wholesale_price FROM products ORDER BY category, name"),
      pool.query(
        "SELECT i.product_id, i.quantity, i.low_stock_threshold, i.store_id, i.distributor_id FROM inventory i WHERE ($1 IN ('customer', 'shopkeeper') AND i.store_id IS NOT NULL) OR ($1 = 'distributor' AND i.distributor_id IS NOT NULL) ORDER BY i.product_id",
        [session.role],
      ),
      pool.query(
        `SELECT o.id, o.status, o.fulfillment, o.total_amount, o.created_at,
          s.name AS store_name, u.display_name AS customer_name,
          COALESCE(json_agg(json_build_object('productId', oi.product_id, 'name', oi.product_name, 'quantity', oi.quantity, 'unit', oi.unit, 'unitPrice', oi.unit_price)) FILTER (WHERE oi.product_id IS NOT NULL), '[]') AS items
         FROM orders o JOIN stores s ON s.id = o.store_id JOIN app_users u ON u.id = o.customer_id
         LEFT JOIN order_items oi ON oi.order_id = o.id
         WHERE ($1 = 'customer' AND o.customer_id = $2) OR ($1 = 'shopkeeper' AND o.created_at >= CURRENT_DATE)
         GROUP BY o.id, s.name, u.display_name ORDER BY o.created_at DESC LIMIT 30`,
        [session.role, session.userId],
      ),
      pool.query(
        `SELECT po.id, po.requested_quantity, po.proposed_quantity, po.status, po.created_at,
          p.id AS product_id, p.name AS product_name, p.unit, p.wholesale_price,
          s.name AS store_name, d.name AS distributor_name,
          dl.tracking_code, dl.status AS delivery_status
         FROM purchase_orders po JOIN products p ON p.id = po.product_id JOIN stores s ON s.id = po.store_id
         JOIN distributors d ON d.id = po.distributor_id LEFT JOIN deliveries dl ON dl.purchase_order_id = po.id
         WHERE ($1 = 'shopkeeper' AND po.shopkeeper_id = $2) OR ($1 = 'distributor')
         ORDER BY po.created_at DESC LIMIT 30`,
        [session.role, session.userId],
      ),
      pool.query("SELECT a.id, a.message, a.entity_type, a.created_at, u.display_name FROM activity_logs a LEFT JOIN app_users u ON u.id = a.user_id ORDER BY a.created_at DESC LIMIT 12"),
      pool.query("SELECT id, name, area FROM distributors ORDER BY name LIMIT 1"),
    ]);

    const store = storeResult.rows[0];
    return NextResponse.json({
      user: { id: session.userId, name: session.name, role: session.role },
      store,
      distributor: distributorResult.rows[0],
      products: productsResult.rows,
      inventory: inventoryResult.rows,
      orders: ordersResult.rows,
      purchaseOrders: purchaseOrdersResult.rows,
      activity: activityResult.rows,
      syncMode: "local-demo-polling",
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Dashboard load failed", error);
    return NextResponse.json({ error: "Could not load shared demo data." }, { status: 503 });
  }
}
