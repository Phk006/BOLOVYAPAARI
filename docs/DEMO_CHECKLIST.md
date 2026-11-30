# End-to-end demonstration checklist

- [ ] Start the project with `docker compose up --build` and open `http://localhost:3000`.
- [ ] Open the customer demo account and add products through voice, text or catalogue controls.
- [ ] Choose delivery or pickup; confirm the itemized price before placing the order.
- [ ] Open the shopkeeper account and verify that the customer order is visible.
- [ ] Accept the order and check that store stock decreases.
- [ ] Create a supplier replenishment request for a low-stock item.
- [ ] Open the distributor account and check the pending retailer request and warehouse stock.
- [ ] Offer a lower quantity and verify the requested quantity remains unchanged while approval is pending.
- [ ] Open the shopkeeper account and explicitly approve the proposed quantity.
- [ ] Dispatch the confirmed purchase order and note its tracking code.
- [ ] Confirm receipt as the shopkeeper and verify store inventory increases.
- [ ] Return to the customer account and confirm the order status has synchronized.
- [ ] If a clean run is needed, reset the local sample database with `docker compose down -v` and `docker compose up --build`.
