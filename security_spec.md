# 조각 Firestore Security Specification

## 1. Data Invariants
1. **Verified Identity Only**: Every read and write requires an authenticated Firebase user with `request.auth.token.email_verified == true` (Google Sign-In).
2. **PII Isolation**: No email, phone number, or address is stored in Firestore. `users/{userId}`, `users/{userId}/avatarWallet/current`, and `users/{userId}/history/{recordId}` are strictly owner-only. `leaderboard/{userId}` and `rooms/{roomId}` contain only non-PII display fields (`uid`/`id`, `nickname`, `avatar`, `avatarStyle`, `stats`).
3. **Single Active Match Lock (Atomicity)**: A user can have at most one `playing` match at a time.
   - Creating `matches/{matchId}` requires `users/{uid}.activeMatchId == null` before commit and `== matchId` after commit (`getAfter`). When `roomId` is linked, the room must be `waiting`, owned by the creator, and transition atomically to `playing` with `activeMatchId == matchId`.
   - Binding as a guest participant sets `users/{uid}.activeMatchId` from `null` to a `playing` match whose `participantIds` includes `uid`.
   - Clearing `users/{uid}.activeMatchId` back to `null` requires `matches/{oldMatchId}.status` to be in `['finished', 'forfeited', 'cancelled']` after commit (`getAfter`).
4. **Multiplayer Turn Gating, Cancel Voting, & Anti-Frame Forfeit**:
   - Only `ownerId` may claim/update `controllerId` (to drive bot turns in a single browser tab).
   - While `playing`, `ownerId` or the currently active human turn seat (`seats[gameState.turnIndex].id == uid && !isBot`) may advance `gameState` with non-decreasing `revision`.
   - Starting a new `cancelProposal` requires `proposedBy == uid` and atomically advances `users/{uid}.cancelQuota` (max 2 proposals per 7 days).
   - Updating a pending `cancelProposal` allows only `proposedBy` or `ownerId` to withdraw (`null`), while any participant may only insert/change their own vote key (`votes[uid] in ['accept', 'reject']`) without altering `proposedBy`, `reason`, or another user's vote.
   - Concluding as `cancelled` with `solo_cancel` is permitted whenever there is no other human seat (`hasNoOtherHumanSeat`, i.e., solo or all-bot-opponent matches), requiring neither consent nor quota consumption. In matches with multiple humans, concluding as `cancelled` requires a pending proposal and every human seat voting `'accept'` (bots are ignored).
   - `ownerId` may update `botSpeed` (`fast` | `normal` | `slow`) on a `playing` match (and `hostId` may update `botSpeed` on the linked `rooms/{roomId}` document while `waiting` or `playing`).
   - Concluding as `forfeited` requires any non-owner to set `forfeitedBy == uid` (preventing a guest from framing the host), while remaining backwards-compatible with legacy owner-only forfeits that omit `forfeitedBy`.
5. **Terminal State Locking & Replay-Safe Win Bonus**:
   - Once `matches/{matchId}.status` is `'finished'`, `'forfeited'`, or `'cancelled'`, no further updates are permitted, and matches can never be deleted.
   - `avatarWallet/current` `+10` win bonuses require an atomic `activeMatchId: matchId -> null` transition for a verified participant, `status == 'finished'`, a matching `history/{recordId}` record with `result == 'win'` and `createdAt == request.time`, and winner verification against the match state (so even deleting history cannot replay a claim, and guests can settle independently after the match ends).
6. **Shared Rooms & Immutable Chat**:
   - `rooms/{roomId}` enforces self-only membership mutations (`participantIds` and `spectatorIds` may only add/remove `request.auth.uid`, with no duplicates).
   - Non-hosts cannot add or remove bot seats (`seats.size()` delta must match `participantIds.size()` delta), cannot transfer `hostId`, and cannot start a match.
   - `rooms/{roomId}` deletion is allowed only while `waiting`, by `hostId`, when no other human remains in `participantIds` or `spectatorIds`.
   - Transitioning a room back from `playing` to `waiting` requires a match participant to atomically link it to a terminal `matches/{activeMatchId}` document.
   - `rooms/{roomId}/messages/{messageId}` is strictly gated on parent room membership (`hostId`, `participantIds`, or `spectatorIds`), enforces `senderId == uid`, and forbids updates and deletes.
   - `lobbyMessages/{messageId}` requires `channel == 'lobby'`, `senderId == uid`, `isSystem == false`, and forbids updates and deletes.
7. **Strict Keys, Types, Bounds, & No Blanket List Queries**:
   - All documents validate exact key sets (`hasAll`/`hasOnly` on create, `affectedKeys().hasOnly(...)` on update), bounded string sizes matching `firebase-blueprint.json`, regex-checked IDs (`^[a-zA-Z0-9_\-]+$`), bounded arrays, and server timestamps (`request.time`).
   - `users` and `matches` forbid `list`. `users/{userId}/history` requires `resource.data.ownerId == request.auth.uid`. `leaderboard` and `rooms` require `resource.data.isPublic == true`. `lobbyMessages` requires `resource.data.channel == 'lobby'`. `rooms/{roomId}/messages` requires parent room membership. `friendships` requires `request.auth.uid in resource.data.users`.
8. **Bootstrapped Admin (`yangdk02@gmail.com`)**:
   - `isAdmin()` strictly requires `isVerifiedUser() && request.auth.token.email == 'yangdk02@gmail.com'` (unverified tokens are rejected).
   - Admin may equip any valid `avatarStyle` on their own account without purchasing items in `avatarWallet/current`, delete non-self `leaderboard/{userId}` entries (for dummy-data cleanup), and delete `rooms/{roomId}` documents. Admin is NOT granted read access to other users' private `users/{userId}` documents or match tampering rights.
9. **Mutual Friendships (`/friendships/{friendshipId}`)**:
   - Document ID must equal the sorted pair `min(requesterId, addresseeId) + '_' + max(requesterId, addresseeId)`, matching sorted `users` (`size == 2`, `users[0] < users[1]`).
   - Creating requires `requesterId == uid`, `status == 'pending'`, `requesterId != addresseeId`, `createdAt == request.time`, `updatedAt == request.time`, exact `profiles` map keyed by both UIDs, and `exists(leaderboard/{addresseeId})`.
   - Updating requires `addresseeId == uid`, `existing.status == 'pending'`, `incoming.status == 'accepted'`, immutable identity/profile/`createdAt` fields, and `affectedKeys().hasOnly(['status', 'updatedAt'])`.
   - Reading (`get`/`list`) and deleting (cancel/decline/unfriend) are restricted strictly to the two UIDs in `users`.

## 2. Casual-Play Threat Model Note
Because this app runs as a static client-side SPA directly against Firestore without a backend server or Cloud Functions:
- Full `gameState` (including all players' card hands) is stored inside `matches/{matchId}` so participants and room spectators can sync directly in real time. A modified client inspecting network traffic could read hidden cards or submit arbitrary legal-shaped `gameState` payloads on its turn.
- Private room `passwordHash` (lowercase SHA-256 of `roomId:password`) is readable inside the `rooms/{roomId}` document and checked client-side prior to joining.
- This architecture is intended for casual play among friends; competitive anti-cheat or strict server-side password hiding would require moving hidden state and action validation to Cloud Functions or a dedicated game server.

## 3. Adversarial Payloads ("Dirty Dozen" + Multiplayer Extensions)
1. **Unauthenticated read of a user account**: `GET /users/alice` with `auth = null` -> `PERMISSION_DENIED`.
2. **Unverified email write**: `UPDATE /users/alice` with `email_verified = false` -> `PERMISSION_DENIED`.
3. **Cross-user profile read (PII/isolation)**: `GET /users/alice` as `bob` -> `PERMISSION_DENIED`.
4. **Identity spoofing on match creation**: `CREATE /matches/m1` as `bob` with `{ "ownerId": "alice", ... }` -> `PERMISSION_DENIED`.
5. **Shadow field injection**: `CREATE /users/alice` with extra field `{ "isAdmin": true }` -> `PERMISSION_DENIED`.
6. **Client-forged timestamp**: `UPDATE /users/alice` with `{ "updatedAt": new Date(0) }` instead of `serverTimestamp()` -> `PERMISSION_DENIED`.
7. **Concurrent second match creation**: `CREATE /matches/m2` while `users/alice.activeMatchId == "m1"` -> `PERMISSION_DENIED`.
8. **Lock bypass without concluding match**: `UPDATE /users/alice` setting `{ "activeMatchId": null }` while `matches/m1.status == "playing"` -> `PERMISSION_DENIED`.
9. **Terminal state mutation**: `UPDATE /matches/m1` changing `gameState` or reverting `status` to `"playing"` after `status == "forfeited"` -> `PERMISSION_DENIED`.
10. **ID poisoning / oversized string**: `UPDATE /users/alice` with `nickname` length 50 -> `PERMISSION_DENIED`.
11. **Value poisoning on allowlisted key**: `UPDATE /users/alice` setting `{ "avatar": "hacker", "updatedAt": request.time }` -> `PERMISSION_DENIED`.
12. **Blanket list query scraping**: `LIST /users`, `LIST /matches`, `LIST /leaderboard`, `LIST /rooms`, or `LIST /lobbyMessages` without required filter clauses -> `PERMISSION_DENIED`.
13. **Room griefing (kicking another player / adding a bot / hijacking host / deleting occupied room)**: non-host `bob` mutating `alice` out of `participantIds`, adding a bot seat, changing `hostId` to `bob`, or calling `DELETE /rooms/r1` -> `PERMISSION_DENIED`.
14. **Non-member room chat & spoofing**: outsider `charlie` reading/writing `rooms/r1/messages`, or `bob` posting with `senderId: "alice"` -> `PERMISSION_DENIED`.
15. **Out-of-turn guest write**: `bob` updating `matches/mp-1` `gameState` while `turnIndex` points to `alice` -> `PERMISSION_DENIED`.
16. **Cancel vote tampering & unauthorized withdraw**: `bob` withdrawing `alice`'s pending proposal or overwriting `alice`'s vote -> `PERMISSION_DENIED`.
17. **Anti-frame forfeit & outsider match read**: `bob` forfeiting without `forfeitedBy: "bob"` (or with `forfeitedBy: "alice"`), or non-participant/non-spectator `charlie` reading `matches/mp-1` -> `PERMISSION_DENIED`.
18. **Win-bonus replay after history delete**: `bob` deleting `users/bob/history/mp-1` and attempting to claim `+10` again on `avatarWallet/current` -> `PERMISSION_DENIED`.
19. **Admin email spoofing (unverified token)**: `DELETE /leaderboard/dummy1` with `email == 'yangdk02@gmail.com'` and `email_verified == false` -> `PERMISSION_DENIED`.
20. **Friendship self-accept or cross-user read**: `alice` (requester) calling `UPDATE /friendships/alice_bob` to set `status: 'accepted'`, or outsider `charlie` calling `GET /friendships/alice_bob` or `LIST /friendships` -> `PERMISSION_DENIED`.
21. **Multiplayer `solo_cancel` abuse**: `alice` calling `UPDATE /matches/mp-1` (with human `bob` seated) setting `status: 'cancelled', endReason: 'solo_cancel'` -> `PERMISSION_DENIED`.
22. **Non-host `botSpeed` tamper**: guest `bob` updating `botSpeed` on `rooms/r1` or `matches/mp-1` -> `PERMISSION_DENIED`.
