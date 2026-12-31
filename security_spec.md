# Egg Dash Security Rules Specification

## 1. Data Invariants
1. All paths default-deny via `match /{document=**} { allow read, write: if false; }`.
2. Private cloud saves (`/users/{userId}/private/{docId}`) contain player email/save state and are strictly readable and writable **only** when `request.auth != null && request.auth.uid == userId && request.auth.token.email_verified == true`.
3. Public profiles (`/users/{userId}/public/{docId}`) contain zero PII and may only be created/updated by the matching verified owner (`userId == request.auth.uid`).
4. Leaderboard documents (`/leaderboard/{entryId}`) contain zero PII (`uid`, `displayName`, `coins`, `speedStat`, `rebirths`, `discoveredCount`, `updatedAt`). Users may only create or update the document whose ID equals `request.auth.uid`.
5. Every `create` and `update` enforces `isValidId()`, strict `hasAll`/`hasOnly` keys (or `affectedKeys().hasOnly(...)` on update), numeric bounds, string `.size()` limits, immutable ownership (`ownerUid`/`uid`), immutable `createdAt`, and server-enforced timestamps (`request.time`).

## 2. Dirty Dozen Payloads (Must All Be Denied)
1. Unauthenticated read of `/users/alice/private/save`.
2. Cross-user read of `/users/alice/private/save` by authenticated user `bob`.
3. Unverified email write (`email_verified: false`) to `/users/alice/private/save`.
4. Shadow field injection (`isAdmin: true`) on `/users/alice/private/save` create.
5. Shadow field injection (`role: "owner"`) on `/leaderboard/alice` update.
6. Identity spoofing (`ownerUid: "alice"`) written by `bob` to `/users/bob/private/save`.
7. Leaderboard entry spoofing: `bob` writing to `/leaderboard/alice`.
8. Oversized `displayName` (200 chars) on `/leaderboard/alice`.
9. Negative `coins` (`-500`) on `/leaderboard/alice`.
10. Client-forged `createdAt` or `updatedAt` timestamp not equal to `request.time`.
11. ID poisoning (`entryId` with invalid characters `alice$bad!` or >128 chars).
12. Modifying immutable `ownerUid` or `createdAt` during an update of `/users/alice/private/save`.
