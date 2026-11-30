# Security Specification — Loja de Material Linda Lajes

## 1. Data Invariants
1. **Admin Privilege Isolation**: Only verified Google accounts matching the bootstrapped owner email (`shoppingdosprecos@gmail.com` with `email_verified == true`) or existing documents in `/admins/{uid}` are administrators. Clients can never self-assign admin status.
2. **Public Catalog vs. Private Orders (PII Isolation)**:
   - `/store/public`, `/categories/{categoryId}`, and `/products/{productId}` contain only non-PII storefront/catalog data and are readable by storefront visitors, while writes are restricted strictly to verified admins.
   - `/orders/{orderId}` and `/orders/{orderId}/items/{itemId}` contain customer PII (`customerName`, `customerPhone`, `address`, `neighborhood`) and can ONLY be read (`get` and `list`) by the order owner (`resource.data.customerUid == request.auth.uid` with `email_verified == true`) or a verified admin.
3. **Order Lifecycle & Immutability**:
   - On creation, `customerUid` must equal `request.auth.uid`, `status` must be `'pendente'`, `paymentStatus` must be `'aguardando'`, `createdAt == request.time`, and `updatedAt == request.time`.
   - `customerUid`, `code`, `id`, and `createdAt` are immutable after creation.
   - Once an order reaches a terminal status (`'concluido'` or `'cancelado'`), non-admin updates are strictly rejected.
4. **Master Gate & Atomicity on Order Line Items**:
   - `/orders/{orderId}/items/{itemId}` validates parent existence via `existsAfter` and parent ownership (`customerUid == request.auth.uid` or `isAdmin()`) via `getAfter` / `get`.
5. **Strict Schema & Resource Limits**:
   - All document IDs match `^[a-zA-Z0-9_-]+$` (`<= 128` chars).
   - Every string field enforces explicit `.size()` bounds; `variants` on products is bounded to `1..30` entries with first element type validation; shadow fields are blocked via `hasOnly()`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on Order Create**: `{ ..., "isAdmin": true, "ghost": 1 }` -> REJECTED (`hasOnly`).
2. **Identity Spoofing on Order Create**: `{ ..., "customerUid": "victim-uid" }` as attacker -> REJECTED (`customerUid == request.auth.uid`).
3. **Email Verification Spoof (Admin Check)**: Auth token with `email: "shoppingdosprecos@gmail.com"` and `email_verified: false` -> REJECTED.
4. **Self-Assigned Admin Record**: Attacker attempts `create` on `/admins/<attackerUid>` -> REJECTED (`isAdmin()` required).
5. **Status Shortcutting on Order Create**: `{ ..., "status": "concluido", "paymentStatus": "pago" }` -> REJECTED.
6. **Terminal State Tampering**: Customer tries to update `/orders/{orderId}` from `concluido` back to `pendente` -> REJECTED.
7. **Cross-Customer Order Read (PII Leak)**: Signed-in user B calls `get` or `list` on user A's order -> REJECTED.
8. **Blanket Order List Query**: Signed-in non-admin calls `collection('orders')` without `where('customerUid', '==', uid)` -> REJECTED by `allow list`.
9. **ID Poisoning**: Document ID with 300 characters or slashes/dots `../../evil` -> REJECTED (`isValidId`).
10. **Orphaned Line Item Write**: Creating `/orders/nonexistent/items/item1` without parent order in the same batch -> REJECTED (`existsAfter`).
11. **Backdated Timestamp**: Creating `/orders/{id}` with client `createdAt` instead of `request.time` -> REJECTED.
12. **Catalog Tampering by Non-Admin**: Signed-in non-admin tries `update` on `/products/prod-1` or `/store/public` -> REJECTED.
