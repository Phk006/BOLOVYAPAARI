INSERT INTO orders (id, request_id, customer_id, store_id, status, fulfillment, total_amount)
VALUES (
  '30000000-0000-4000-8000-000000000001',
  '40000000-0000-4000-8000-000000000001',
  '00000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000001',
  'pending', 'delivery', 102.00
)
ON CONFLICT DO NOTHING;

INSERT INTO order_items (order_id, product_id, product_name, quantity, unit, unit_price) VALUES
  ('30000000-0000-4000-8000-000000000001', 'milk', 'Nandini Toned Milk', 1, 'packet', 26.00),
  ('30000000-0000-4000-8000-000000000001', 'bread', 'Fresh White Bread', 2, 'packet', 38.00)
ON CONFLICT DO NOTHING;

INSERT INTO purchase_orders (id, shopkeeper_id, store_id, distributor_id, product_id, requested_quantity, status)
VALUES (
  '50000000-0000-4000-8000-000000000001',
  '00000000-0000-4000-8000-000000000002',
  '10000000-0000-4000-8000-000000000001',
  '20000000-0000-4000-8000-000000000001',
  'atta', 50, 'pending'
)
ON CONFLICT DO NOTHING;

INSERT INTO activity_logs (user_id, entity_type, entity_id, message) VALUES
  ('00000000-0000-4000-8000-000000000001', 'order', '30000000-0000-4000-8000-000000000001', 'Ananya Rao sent a grocery order to Sri Lakshmi Stores.'),
  ('00000000-0000-4000-8000-000000000002', 'purchase_order', '50000000-0000-4000-8000-000000000001', 'Sri Lakshmi Stores requested 50 units of Whole Wheat Flour from the distributor.');
