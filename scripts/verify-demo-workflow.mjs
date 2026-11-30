const baseUrl = process.env.BASE_URL ?? "http://localhost:3000";
const accounts = {
  customer: "00000000-0000-4000-8000-000000000001",
  shopkeeper: "00000000-0000-4000-8000-000000000002",
  distributor: "00000000-0000-4000-8000-000000000003",
};

function assert(condition, message) {
  if (!condition) throw new Error(`FAIL: ${message}`);
  console.log(`PASS: ${message}`);
}

async function request(path, { cookie, method = "GET", body } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { ...(cookie ? { Cookie: cookie } : {}), ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const payload = await response.json().catch(() => ({}));
  return { status: response.status, payload };
}

async function login(userId) {
  const response = await fetch(`${baseUrl}/api/session`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId }),
  });
  const payload = await response.json();
  const setCookie = response.headers.get("set-cookie") ?? "";
  const cookie = setCookie.split(";")[0];
  if (!response.ok || !cookie) throw new Error(`Demo login failed (${response.status}): ${payload.error ?? "session cookie missing"}`);
  return { cookie, payload };
}

async function run() {
  const unauthorized = await request("/api/dashboard");
  assert(unauthorized.status === 401, "backend rejects dashboard access without a role session");

  const customer = await login(accounts.customer);
  const shopkeeper = await login(accounts.shopkeeper);
  const distributor = await login(accounts.distributor);
  assert(customer.payload.user.role === "customer" && shopkeeper.payload.user.role === "shopkeeper" && distributor.payload.user.role === "distributor", "all three demo roles sign in with server-issued sessions");

  const forbiddenPurchase = await request("/api/purchase-orders", { cookie: customer.cookie, method: "POST", body: { productId: "milk", quantity: 5 } });
  assert(forbiddenPurchase.status === 403, "customer cannot create a shopkeeper purchase order");
  const customerDashboard = await request("/api/dashboard", { cookie: customer.cookie });
  const shopDashboard = await request("/api/dashboard", { cookie: shopkeeper.cookie });
  assert(customerDashboard.status === 200 && shopDashboard.status === 200, "customer and shopkeeper see the shared seeded catalog");
  assert(customerDashboard.payload.inventory.some((row) => row.product_id === "milk" && Number(row.quantity) > 0), "customer sees real nearby-store availability");

  const beforeMilk = Number(shopDashboard.payload.inventory.find((row) => row.product_id === "milk").quantity);
  const beforeBread = Number(shopDashboard.payload.inventory.find((row) => row.product_id === "bread").quantity);
  const requestId = crypto.randomUUID();
  const cart = { requestId, fulfillment: "delivery", items: [{ productId: "milk", quantity: 1 }, { productId: "bread", quantity: 2 }] };
  const placed = await request("/api/orders", { cookie: customer.cookie, method: "POST", body: cart });
  assert(placed.status === 201 && placed.payload.order.status === "pending", "confirmed customer cart creates a pending order");
  assert(Number(placed.payload.order.total_amount) === 102, "order total uses catalogue prices for milk and bread");

  const duplicate = await request("/api/orders", { cookie: customer.cookie, method: "POST", body: cart });
  assert(duplicate.status === 200 && duplicate.payload.duplicate === true, "repeated request ID returns the original order instead of duplicating it");

  const accepted = await request(`/api/orders/${placed.payload.order.id}`, { cookie: shopkeeper.cookie, method: "PATCH", body: { action: "accept" } });
  assert(accepted.status === 200 && accepted.payload.order.status === "accepted", "shopkeeper accepts the customer order");
  const forbiddenAccept = await request(`/api/orders/${placed.payload.order.id}`, { cookie: distributor.cookie, method: "PATCH", body: { action: "accept" } });
  assert(forbiddenAccept.status === 403, "distributor cannot accept a customer order");

  const purchase = await request("/api/purchase-orders", { cookie: shopkeeper.cookie, method: "POST", body: { productId: "milk", quantity: 50 } });
  assert(purchase.status === 201 && purchase.payload.purchaseOrder.status === "pending", "shopkeeper sends a 50-packet milk replenishment request");
  const milkProduct = shopDashboard.payload.products.find((product) => product.id === "milk");
  assert(Number(purchase.payload.purchaseOrder.requested_quantity) === 50 && Number(milkProduct.wholesale_price) === 23, "milk purchase order quantity and catalogue wholesale price are available");
  assert(Number(purchase.payload.purchaseOrder.requested_quantity) * Number(milkProduct.wholesale_price) === 1150, "milk purchase order total is calculated from catalogue pricing");
  const purchaseOrderId = purchase.payload.purchaseOrder.id;
  const offer = await request(`/api/purchase-orders/${purchaseOrderId}`, { cookie: distributor.cookie, method: "PATCH", body: { action: "confirm", availableQuantity: 45 } });
  assert(offer.status === 200 && offer.payload.purchaseOrder.status === "revision_pending" && Number(offer.payload.purchaseOrder.requested_quantity) === 50, "distributor proposes 45 of 50 without changing the shopkeeper order");

  const shopBeforeApproval = await request("/api/dashboard", { cookie: shopkeeper.cookie });
  const revision = shopBeforeApproval.payload.purchaseOrders.find((po) => po.id === purchaseOrderId);
  assert(Number(revision.proposed_quantity) === 45 && Number(revision.requested_quantity) === 50, "shopkeeper sees the proposed revision and original quantity separately");
  const approval = await request(`/api/purchase-orders/${purchaseOrderId}`, { cookie: shopkeeper.cookie, method: "PATCH", body: { action: "approve_revision" } });
  assert(approval.status === 200 && approval.payload.purchaseOrder.status === "confirmed" && Number(approval.payload.purchaseOrder.requested_quantity) === 45, "only shopkeeper approval changes the confirmed quantity to 45");

  const dispatch = await request(`/api/purchase-orders/${purchaseOrderId}`, { cookie: distributor.cookie, method: "PATCH", body: { action: "dispatch" } });
  assert(dispatch.status === 200 && dispatch.payload.purchaseOrder.status === "dispatched", "distributor dispatches the shopkeeper-approved quantity");
  const receive = await request(`/api/purchase-orders/${purchaseOrderId}`, { cookie: shopkeeper.cookie, method: "PATCH", body: { action: "receive" } });
  assert(receive.status === 200 && receive.payload.purchaseOrder.status === "received", "shopkeeper confirms delivery receipt");

  const finalShop = await request("/api/dashboard", { cookie: shopkeeper.cookie });
  const finalCustomer = await request("/api/dashboard", { cookie: customer.cookie });
  const finalMilk = Number(finalShop.payload.inventory.find((row) => row.product_id === "milk").quantity);
  const finalBread = Number(finalShop.payload.inventory.find((row) => row.product_id === "bread").quantity);
  assert(finalMilk === beforeMilk - 1 + 45 && finalBread === beforeBread - 2, "customer order decrements stock once and approved milk delivery adds 45 packets");
  assert(finalCustomer.payload.orders.some((order) => order.id === placed.payload.order.id && order.status === "accepted"), "customer sees the accepted order through shared data");
  console.log("Workflow verification completed.");
}

run().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
