# Security Specification — 8420 Pages Firestore Rules

## 1. Data Invariants
1. **Identity & No Self-Escalation**: Users may only create/update their own `/users/{userId}` and `/users/{userId}/private/info` documents. Only verified admins (`mypostcodepages@gmail.com` or records in `/admins/{uid}`) can write `/admins`, `/categories`, `/settings`, or approve/reject providers.
2. **PII Isolation**: Private user phone/email records live under `/users/{userId}/private/{docId}` and are strictly readable only by the owner or an admin. Service requests (`/requests/{requestId}`) are readable only by `customerUid`, `providerOwnerUid`, or an admin.
3. **Provider Approval Gate**: A user creating `/providers/{providerId}` must set `ownerUid == request.auth.uid` and `approvalStatus == 'pending'`. Only an admin can set `approvalStatus` to `'approved'` or `'rejected'`. Public visitors can only list/read providers that are both `'approved'` and `'active'`.
4. **Strict Request-to-Review Progression**: Service requests start as `'sent'`, move `'sent' -> 'accepted' | 'declined'` (provider only), `'accepted' -> 'provider_completed'` (provider only), and `'provider_completed' -> 'customer_confirmed'` (customer only).
5. **Atomic Verified Reviews**: A `/reviews/{reviewId}` document can only be created when the linked `/requests/{requestId}` belongs to `request.auth.uid`, has `status == 'customer_confirmed'`, has no existing `reviewId`, and is updated atomically in the same batch (`getAfter(...).data.reviewId == reviewId`). Reviews can never be deleted, and providers can only add a one-time `providerReply`.
6. **Temporal Integrity & Path Guards**: All document IDs are validated with `isValidId()`, all strings enforce `.size()` bounds, all arrays enforce `.size() <= MAX`, and `createdAt`/`updatedAt` strictly enforce `request.time`.
7. **Participant-Isolated Messaging**: `/conversations/{conversationId}` strictly limits `participantUids` to 2 valid UIDs, allows read/list/create only for verified participants or admins, and restricts `/conversations/{conversationId}/messages/{messageId}` via parent `get()` (`isConversationParticipant`) and `senderUid == request.auth.uid`.
8. **Listing Legitimacy Flags & Subscription Payments Isolation**: `/listingFlags/{flagId}` allows any verified user to create an `'open'` flag against a `'provider'` or `'product'`, while only the reporter or an admin can read/list flags and only an admin can resolve them. `/payments/{paymentId}` allows creation only by the matching `providerOwnerUid` or an admin, and read/list strictly by the provider owner or an admin.
9. **Business Deletion Audit & Subcollection Ownership**: `/providers/{providerId}` deletion is restricted to `existing().ownerUid == request.auth.uid` or admins, and requires a logged reason under `/deletedBusinesses/{recordId}`. Overflow price list attachments under `/providers/{providerId}/priceListFiles/{fileId}` allow writes strictly by the matching provider owner or admins, and public reads only when the parent listing is `'approved'` and `'active'`.
10. **Non-Enumerable Hashed BanLocks**: Suspended accounts create deterministic SHA-256 locks under `/banLocks/{lockId}` containing zero PII (`email`, `phone`, `SA ID`), supporting exact `get()` checks without ever allowing `list()` enumeration. Plaintext 13-digit SA IDs are never stored in Firestore or browser storage; only `idNumberHash` and `idNumberMasked` are persisted on `/providers/{providerId}`.
11. **Ban Appeal Progression**: Banned users can only create `/banAppeals/{appealId}` with `uid == request.auth.uid`, `status == 'open'`, and no `adminNote`. Only verified admins can resolve appeals (`'reinstated'` or `'rejected'`) and write/lift `/bans/{banId}` or `/banLocks/{lockId}`.
12. **Bounded Marketplace Product Specs**: Optional `specs` map on `/products/{productId}` strictly enforces `hasOnly` across the 24 allowed Vehicle, Clothing, and Property keys, string `.size()` bounds, integer ranges (`vehicleYear` 1950–2035, `vehicleMileageKm` 0–2000000, `propertyBedrooms`/`propertyBathrooms` 0–50), and `externalUrl` length `<= 240`.

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Shadow Admin Claim**: User writes `{ uid: auth.uid, displayName: "Betsie", area: "Newton", isAdmin: true, ... }` to `/users/{uid}`.
2. **Self-Approved Provider**: User creates `/providers/{id}` with `approvalStatus: "approved"` instead of `"pending"`.
3. **Owner Spoofing**: User A creates `/providers/{id}` with `ownerUid: "user-B"`.
4. **Cross-User PII Read**: Signed-in User A calls `get()` on `/users/user-B/private/info`.
5. **Blanket Request Scrape**: Signed-in User A calls `list()` on `/requests` without filtering to `customerUid == auth.uid` or `providerOwnerUid == auth.uid`.
6. **Unverified Review Forgery**: Customer creates `/reviews/{id}` referencing a request still in `status: "sent"`.
7. **Duplicate Review**: Customer creates a second `/reviews/{id2}` for a request that already has `reviewId`.
8. **Review Deletion by Provider**: Provider attempts `delete()` on a negative `/reviews/{id}` document.
9. **Review Tampering by Provider**: Provider attempts `update()` on `/reviews/{id}` changing `rating` or `comment`.
10. **Status Skipping**: Customer updates `/requests/{id}` directly from `'sent'` to `'customer_confirmed'`.
11. **1MB Payload / ID Poisoning**: Attacker creates `/providers/{2000-char-id}` or injects a 50,000-char `description`.
12. **Unverified Email Bypass**: Attacker sends a token matching admin email with `email_verified: false`.
13. **Cross-User Conversation Read / Message Injection**: User C attempts to list `/conversations` without `array-contains` on their UID or write to `/conversations/{convAB}/messages/{msg}` where they are not in `participantUids`.
14. **Self-Resolved Listing Flag / Cross-User Payment Scrape**: Regular user attempts to update `/listingFlags/{flagId}` status to `'dismissed'` or list `/payments` belonging to another `providerOwnerUid`.
15. **BanLock Enumeration**: Any user attempts `list()` on `/banLocks`.
16. **Self-Reinstatement / Unauthorized Ban**: Suspended user updates `/banAppeals/{appealId}` setting `status: "reinstated"` or writes `/bans/{banId}`.
17. **Non-Owner Price File Injection**: Signed-in User B attempts to write `/providers/provOwner/priceListFiles/{fileId}`.
18. **Unbounded / Unknown Product Specs Poisoning**: Seller writes `/products/{productId}` with arbitrary keys inside `specs`, out-of-range `vehicleYear`, or oversized `externalUrl`.

