# Darjeeling Quest AI — Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Default-Deny Safety Net**: Every path not explicitly matched is denied.
2. **PII Isolation**: User email addresses live strictly under `/users/{userId}/private/{docId}` readable/writable only by `isOwner(userId)` or `isAdmin()`. Public profiles under `/users/{userId}` contain zero email, phone, or address fields.
3. **Bootstrap Admin Integrity**: Only verified `pankajsingha303@gmail.com` (`request.auth.token.email_verified == true`) or entries in `/admins/{uid}` possess admin rights. Users cannot self-assign `role` or `isAdmin`.
4. **Canonical Answers Server-Only**: Riddle answers and verification secrets remain exclusively on the Express backend; `/riddles/{riddleId}` never stores plaintext answers.
5. **Ownership & Immutability**: `progress`, `submissions`, and `leaderboard` entries require `uid == request.auth.uid`, enforce `isValidId()`, enforce string length bounds, and enforce server timestamps (`request.time`) on creation/update.
6. **Admin-Only Catalog Writes**: `locations`, `quests`, `riddles`, `achievements`, `rewards`, `events`, and `/admins` can only be mutated by `isAdmin()`.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated read of `/users/u1/private/info` -> `PERMISSION_DENIED`
2. Non-owner read of `/users/u2/private/info` by `u1` -> `PERMISSION_DENIED`
3. Shadow field injection on `/users/u1` (`{ isAdmin: true }`) -> `PERMISSION_DENIED`
4. Oversized string DoS on `/users/u1.username` (500 chars > 48) -> `PERMISSION_DENIED`
5. Invalid path ID poisoning (`/users/..%2Fadmin`) -> `PERMISSION_DENIED`
6. Spoofed `uid` on `/progress/p1` (`uid: "victim"`) -> `PERMISSION_DENIED`
7. Client-forged `createdAt` timestamp on `/submissions/s1` -> `PERMISSION_DENIED`
8. Non-admin mutation on `/locations/batasia_loop` -> `PERMISSION_DENIED`
9. Non-admin delete on `/leaderboard/u2` -> `PERMISSION_DENIED`
10. Unverified email admin spoof (`email: "pankajsingha303@gmail.com", email_verified: false`) -> `PERMISSION_DENIED`
11. Status transition tampering on `/submissions/s1` after `status: "verified"` -> `PERMISSION_DENIED`
12. Unbounded list query on `/submissions` by non-admin without `uid` filter -> `PERMISSION_DENIED`
