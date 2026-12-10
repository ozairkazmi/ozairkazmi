# ORBIT Firestore Security Specification

## 1. Data Invariants
1. **Identity Integrity**: Every user-created document (`users`, `posts`, `comments`, `likes`, `follows`, `blocks`, `mutes`, `bookmarks`, `stories`, `communities`, `messages`, `notifications`, `reports`) must bind its owner/author field to `request.auth.uid` and require `request.auth.token.email_verified == true`.
2. **PII Isolation**: Email addresses and dates of birth live exclusively in `/users/{userId}/private/account`, accessible only by `request.auth.uid == userId`. Public `/users/{userId}` contains zero PII.
3. **Username Uniqueness**: `/usernames/{usernameLower}` reserves usernames globally; a user may only create a reservation pointing to their own `uid` and delete their own reservation.
4. **No Self-Follow / Duplicate Follow**: `/follows/{followerId}_{followingId}` enforces `followerId == request.auth.uid`, `followerId != followingId`, and deterministic composite ID to block duplicates.
5. **Atomic Counter Integrity**: Liking/unliking a post or adding/removing a comment updates `/posts/{postId}` counters atomically alongside the subcollection write using `existsAfter()` / `!existsAfter()`.
6. **Private Messaging Isolation**: Conversations and messages are accessible exclusively to the 2 participants listed in `participantIds`.
7. **Gravity Circle Master Gate**: Private community posts and membership requests enforce membership or ownership via `get()`/`exists()` against `/communities/{communityId}` and `/communities/{communityId}/members/{userId}`.
8. **Temporal Integrity**: All `createdAt` and `updatedAt` fields must equal `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on Profile**: `{ uid: attacker, ..., isAdmin: true }` -> Rejected (`hasOnly` check).
2. **Identity Spoofing on Post**: `{ authorId: victimUid, content: "hello", ... }` -> Rejected (`authorId == request.auth.uid`).
3. **Unverified Email Write**: Creating a post with `email_verified: false` -> Rejected.
4. **PII Cross-Read**: Attacker reading `/users/{victimUid}/private/account` -> Rejected.
5. **Self-Follow**: Creating `/follows/{uid}_{uid}` -> Rejected (`followerId != followingId`).
6. **Counter Manipulation Without Like**: Updating `/posts/{postId}` `{ likesCount: 9999 }` directly -> Rejected (`existsAfter` check).
7. **Unauthorized Post Edit/Delete**: Updating or deleting another author's post -> Rejected.
8. **Private Conversation Snooping**: Listing or reading `/conversations/{otherConv}` -> Rejected (`uid in participantIds`).
9. **Message Sender Spoofing**: Sending a message in a shared conversation with `senderId: otherUid` -> Rejected.
10. **Notification Injection for Self or Fake Actor**: Creating notification with `actorId != request.auth.uid` or reading someone else's notifications -> Rejected.
11. **ID Poisoning**: Creating a document with an oversized or invalid character ID (> 128 chars or spaces) -> Rejected (`isValidId`).
12. **Client Timestamp Forgery**: Creating a post with backdated `createdAt` (`!= request.time`) -> Rejected.
