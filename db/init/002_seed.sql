INSERT INTO app_users (id, display_name, role, email) VALUES
  ('00000000-0000-4000-8000-000000000001', 'Ananya Rao', 'customer', 'customer@demo.bolovyapaari'),
  ('00000000-0000-4000-8000-000000000002', 'Ramesh Shetty', 'shopkeeper', 'shopkeeper@demo.bolovyapaari'),
  ('00000000-0000-4000-8000-000000000003', 'Bengaluru Wholesale Team', 'distributor', 'distributor@demo.bolovyapaari')
ON CONFLICT (id) DO NOTHING;

INSERT INTO stores (id, name, area, shopkeeper_id) VALUES
  ('10000000-0000-4000-8000-000000000001', 'Sri Lakshmi Stores', 'Jayanagar, Bengaluru', '00000000-0000-4000-8000-000000000002')
ON CONFLICT (id) DO NOTHING;

INSERT INTO distributors (id, name, area, owner_id) VALUES
  ('20000000-0000-4000-8000-000000000001', 'Bengaluru Wholesale Suppliers', 'Peenya, Bengaluru', '00000000-0000-4000-8000-000000000003')
ON CONFLICT (id) DO NOTHING;

INSERT INTO products (id, name, category, unit, aliases, retail_price, wholesale_price) VALUES
  ('milk', 'Nandini Toned Milk', 'Dairy', 'packet', '["milk", "haalu", "doodh"]', 26.00, 23.00),
  ('bread', 'Fresh White Bread', 'Bakery', 'packet', '["bread", "toast"]', 38.00, 31.00),
  ('rice', 'Sona Masoori Rice', 'Staples', 'kg', '["rice", "akki", "chawal"]', 68.00, 58.00),
  ('atta', 'Whole Wheat Flour', 'Staples', 'kg', '["atta", "wheat flour", "godhi hittu"]', 52.00, 43.00),
  ('sugar', 'Fine Sugar', 'Staples', 'kg', '["sugar", "sakkare", "cheeni"]', 48.00, 40.00),
  ('oil', 'Sunflower Oil', 'Cooking', 'litre', '["oil", "cooking oil", "enne"]', 148.00, 132.00),
  ('eggs', 'Farm Fresh Eggs', 'Dairy & Eggs', 'piece', '["eggs", "motte", "anda"]', 8.00, 6.50),
  ('biscuits', 'Parle-G Biscuits', 'Snacks', 'packet', '["biscuits", "parle-g", "biscuit"]', 10.00, 8.00),
  ('tea', 'Brooke Bond Tea', 'Beverages', 'packet', '["tea", "chai"]', 62.00, 53.00),
  ('coffee', 'Instant Coffee', 'Beverages', 'jar', '["coffee", "kaapi"]', 145.00, 128.00)
ON CONFLICT (id) DO NOTHING;

INSERT INTO inventory (store_id, product_id, quantity, low_stock_threshold)
SELECT '10000000-0000-4000-8000-000000000001', id, quantity, threshold
FROM (VALUES
  ('milk', 38, 12), ('bread', 24, 8), ('rice', 42, 10), ('atta', 9, 10),
  ('sugar', 20, 8), ('oil', 6, 8), ('eggs', 72, 24), ('biscuits', 35, 12),
  ('tea', 14, 6), ('coffee', 8, 5)
) AS stock(id, quantity, threshold)
ON CONFLICT DO NOTHING;

INSERT INTO inventory (distributor_id, product_id, quantity, low_stock_threshold)
SELECT '20000000-0000-4000-8000-000000000001', id, quantity, 25
FROM (VALUES
  ('milk', 250), ('bread', 180), ('rice', 500), ('atta', 320), ('sugar', 280),
  ('oil', 160), ('eggs', 600), ('biscuits', 400), ('tea', 180), ('coffee', 120)
) AS stock(id, quantity)
ON CONFLICT DO NOTHING;

INSERT INTO activity_logs (user_id, entity_type, message) VALUES
  ('00000000-0000-4000-8000-000000000002', 'system', 'Sri Lakshmi Stores demo inventory is ready.'),
  ('00000000-0000-4000-8000-000000000003', 'system', 'Bengaluru Wholesale Suppliers demo catalogue is ready.');
