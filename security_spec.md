# Security Specification — Petal & Loom Store

## 1. Data Invariants
1. Default-deny catch-all at root of `match /databases/{database}/documents`.
2. Admin privilege is determined solely by verified owner email (`anikb7960@gmail.com` with `email_verified == true`) or existence of `/admins/{request.auth.uid}`.
3. Users may only create their own `/users/{userId}` document with `role == 'customer'` and cannot escalate `role`.
4. Products and broadcasts are publicly readable for browsing, and writable only by admins.
5. Reviews are publicly readable; creation requires verified authenticated user where `userId == request.auth.uid` and `productId` exists.
6. Orders contain PII (name, email, phone, address). Reads/lists are strictly restricted to `resource.data.userId == request.auth.uid || isAdmin()`.
7. Order items array is bounded to `1..20` entries with map check on index `0`.
8. Order status transitions to terminal states (`delivered`, `cancelled`) are locked against non-admin updates.
9. Private order notifications under `/users/{userId}/notifications/{notificationId}` are readable only by `userId` or admin; customers can only toggle `read`.
10. Every document ID matches `^[a-zA-Z0-9_\-]+$` with length <= 128; every string has explicit `.size()` bounds.

## 2. Dirty Dozen Malicious Payloads (All Must Return `PERMISSION_DENIED`)
1. **Self-promoted admin profile**: `POST /users/u1` with `{ role: "admin", ... }` as customer.
2. **Unverified admin email spoof**: Write to `/products/p1` with `email: "anikb7960@gmail.com"` and `email_verified: false`.
3. **Shadow field on product**: Admin creates `/products/p1` with unexpected field `isVerified: true`.
4. **Price poisoning**: Customer updates `/products/p1` with `{ price: 0.01 }`.
5. **Cross-user order read**: User B attempts `GET /orders/order-of-user-A`.
6. **Unfiltered order list**: Non-admin executes unfiltered `list /orders`.
7. **Order identity spoofing**: User A creates `/orders/o1` with `userId: "user-B"`.
8. **Forged order status on create**: User A creates `/orders/o1` with `status: "delivered"`.
9. **Customer order status jump**: User A updates `/orders/o1` to `status: "shipped"`.
10. **Oversized ID poisoning**: Write to `/reviews/<2000-char-id>`.
11. **Forged review timestamp**: User A creates `/reviews/r1` with backdated `createdAt`.
12. **Cross-user notification read**: User B reads `/users/user-A/notifications/n1`.
