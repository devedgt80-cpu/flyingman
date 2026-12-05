# Security Specification: Flying Superhero Educational Game

## 1. Data Invariants
- Users can only read/write their own user profile document (`/users/{userId}`).
- Any signed-in user or anonymous guest can create a leaderboard entry with their valid score and user identification.
- Community Question Packs can be read publicly when `isPublic == true` or by their creator.
- Community Question Packs can only be created, edited, or deleted by their respective creator (`creatorId == request.auth.uid`).
- Game session logs can only be created by the authenticated owner (`userId == request.auth.uid`).
- Test connection doc (`/test/connection`) is readable by all clients to verify network/Firestore availability.

## 2. Dirty Dozen Test Cases (Negative Validation Matrix)
1. **Unauthenticated User Profile Update**: Attempting to overwrite `/users/targetUser` without auth -> Rejected.
2. **User Profile ID Mismatch**: Authenticated user trying to edit another user's document -> Rejected.
3. **Ghost Field Poisoning in User Doc**: Adding unauthorized admin/privilege flags -> Rejected.
4. **Leaderboard Spoofing**: Submitting a leaderboard entry with `userId != request.auth.uid` when logged in -> Rejected.
5. **Leaderboard Huge Payload**: Injecting arbitrary 1MB payload string -> Rejected.
6. **Question Pack Theft**: Modifying another teacher's question pack -> Rejected.
7. **Private Pack Scraping**: Listing private question packs belonging to other users -> Rejected.
8. **Invalid Entity Schema on Creation**: Omission of mandatory properties in QuestionPack -> Rejected.
9. **Fake Game Session Write**: Writing game sessions under a foreign UID -> Rejected.
10. **Timestamp Manipulation**: Submitting invalid client timestamps into server time fields -> Rejected.
11. **Excessive String Length Attack**: Injecting >10,000 char strings into question fields -> Rejected.
12. **Blind Collection Sweep / Blanket Read**: Non-filtered unbounded list operations on private sub-data -> Rejected.
