# Security Specification — Self Attendance Pro

## 1. Data Invariants
1. Every document under `/users/{userId}` contains private PII (email, mobile, address) and can ONLY be read, created, updated, or deleted by the authenticated owner whose `request.auth.uid == userId` and whose email is verified (`request.auth.token.email_verified == true`).
2. Every monthly attendance document under `/users/{userId}/months/{monthKey}` MUST belong to an existing parent user document `/users/{userId}` and have `ownerId == request.auth.uid`.
3. `monthKey` path IDs MUST strictly match `^[0-9]{4}_(0[1-9]|1[0-2])$`.
4. `ownerId` and `createdAt` are immutable after creation.
5. All `createdAt` and `updatedAt` timestamps MUST equal `request.time`.
6. No client-side shadow/ghost fields are allowed (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update).
7. Every string field and map is bounded by explicit `.size()` checks to prevent storage/resource exhaustion.
8. `allow list` on `/users/{userId}/months` strictly verifies both `isOwner(userId)` AND `resource.data.ownerId == request.auth.uid`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Cross-user read**: Authenticated User A tries `get /users/USER_B`.
2. **Cross-user month write**: Authenticated User A tries `create /users/USER_B/months/2026_12`.
3. **Unverified email write**: User A with `email_verified: false` tries `create /users/USER_A`.
4. **Owner spoofing**: User A tries `create /users/USER_A` with `{ ownerId: "USER_B" }`.
5. **Ghost/shadow field**: User A tries `create /users/USER_A` with extra `{ isAdmin: true }`.
6. **Privilege escalation update**: User A tries `update /users/USER_A` changing `ownerId`.
7. **Timestamp forgery**: User A tries `create /users/USER_A/months/2026_12` with client timestamp instead of `serverTimestamp()`.
8. **Invalid month key poisoning**: User A tries `create /users/USER_A/months/2026_99` or 200-char ID.
9. **Oversized string poisoning**: User A tries `update /users/USER_A` with 5000-char `companyName`.
10. **Map bloat attack**: User A tries `create /users/USER_A/months/2026_12` with 40 keys in `entries`.
11. **Invalid enum mode**: User A tries `update /users/USER_A` with `allTimeMode: "unlimited"`.
12. **Unscoped collection list**: User A tries `list /users` (no `allow list` granted on `/users`).
