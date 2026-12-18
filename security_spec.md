# JOGAK Firestore Security Specification

## 1. Data Invariants
1. **Verified Identity Only**: Every read and write requires an authenticated Firebase user with `request.auth.token.email_verified == true` (Google Sign-In).
2. **PII Isolation**: No email, phone number, or address is stored in Firestore. `users/{userId}` and `users/{userId}/history/{recordId}` are strictly owner-only. `leaderboard/{userId}` contains only non-PII display fields (`uid`, `nickname`, `avatar`, `stats`, `isPublic`, `updatedAt`).
3. **Single Active Match Lock (Atomicity)**: A user can have at most one `playing` match at a time.
   - Creating `matches/{matchId}` requires `users/{uid}.activeMatchId == null` before commit and `== matchId` after commit (`getAfter`).
   - Clearing `users/{uid}.activeMatchId` back to `null` requires `matches/{oldMatchId}.status` to transition into `['finished', 'forfeited', 'cancelled']` in the same atomic commit (`getAfter`).
4. **Terminal State Locking**: Once `matches/{matchId}.status` is `'finished'`, `'forfeited'`, or `'cancelled'`, no further updates are permitted, and matches can never be deleted.
5. **History Immutability & Master Gate**: `users/{userId}/history/{recordId}` requires the parent `users/{userId}` document to exist, verifies `ownerId == userId == request.auth.uid`, verifies `matches/{matchId}` exists and belongs to the user, forbids updates, and allows owner-only deletion only for explicit stats reset.
6. **Strict Keys, Types, & Bounds**: All documents validate exact key sets (`hasAll`/`hasOnly` on create, `affectedKeys().hasOnly(...)` on update), bounded string sizes, regex-checked IDs (`^[a-zA-Z0-9_\-]+$`), bounded arrays (`seats.size() >= 1 && <= 6`), and server timestamps (`request.time`).
7. **No Blanket List Queries**: `users` and `matches` forbid `list`. `users/{userId}/history` requires `resource.data.ownerId == request.auth.uid`. `leaderboard` requires `resource.data.isPublic == true`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated read of a user account**: `GET /users/alice` with `auth = null` -> `PERMISSION_DENIED`.
2. **Unverified email write**: `CREATE /users/alice` with `email_verified = false` -> `PERMISSION_DENIED`.
3. **Cross-user profile read (PII/isolation)**: `GET /users/alice` as `bob` -> `PERMISSION_DENIED`.
4. **Identity spoofing on match creation**: `CREATE /matches/m1` as `bob` with `{ "ownerId": "alice", ... }` -> `PERMISSION_DENIED`.
5. **Shadow field injection**: `CREATE /users/alice` with extra field `{ "isAdmin": true }` -> `PERMISSION_DENIED`.
6. **Client-forged timestamp**: `CREATE /users/alice` with `{ "createdAt": "2020-01-01T00:00:00Z" }` instead of `serverTimestamp()` -> `PERMISSION_DENIED`.
7. **Concurrent second match creation**: `CREATE /matches/m2` while `users/alice.activeMatchId == "m1"` -> `PERMISSION_DENIED`.
8. **Lock bypass without concluding match**: `UPDATE /users/alice` setting `{ "activeMatchId": null }` while `matches/m1.status == "playing"` -> `PERMISSION_DENIED`.
9. **Terminal state mutation**: `UPDATE /matches/m1` changing `gameState` or reverting `status` to `"playing"` after `status == "forfeited"` -> `PERMISSION_DENIED`.
10. **ID poisoning / oversized string**: `CREATE /matches/bad..id..or..150chars` or `nickname` with length 50 -> `PERMISSION_DENIED`.
11. **Value poisoning on allowlisted key**: `UPDATE /users/alice` setting `{ "avatar": "hacker", "updatedAt": request.time }` -> `PERMISSION_DENIED`.
12. **Blanket list query scraping**: `LIST /users` or `LIST /matches` or `LIST /leaderboard` without `where('isPublic', '==', true)` -> `PERMISSION_DENIED`.
