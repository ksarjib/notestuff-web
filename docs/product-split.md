# NoteStuff and My Day rollout

The safe baseline is [fe25a904](https://github.com/ksarjib/notestuff-web/tree/backup/combined-fe25a904) on backup/combined-fe25a904. This is a source snapshot. It does not back up the database.

## Phase 1 — side-by-side release

- Keep the combined app at / and its public demo at /demo. Preserve existing invitations, query parameters and the origin used for local drafts.
- Launch NoteStuff at /notes and My Day at /myday. Each has a scoped app manifest, app icon, navigation and tour. Visitors can use /notes/demo and /myday/demo without signing in. Changes in a demo reset on refresh.
- Keep authentication, profiles, storage, data ownership and permissions in the current Supabase project. No table moves, copied users, policy changes or data conversions.
- Both apps share the same shell and release today. Load specialized editors on demand. My Day reads note summaries for private attachment selection. Opening an attachment launches Notes in another tab. Only an explicitly shared canvas snapshot goes to Social.

## Phase 2 — verify feature coverage before retiring anything

| Surface | What to verify |
| --- | --- |
| Notes | Create, rename, search, tag, file, reopen, delete and restore a draft. Test all six types, bullet continuation, tables, sticky notes, fill, diagram shapes, undo, redo, Save, Save as new and snapshots. |
| Collaboration | Open an old invitation and a new one with two accounts. Verify read-only and edit permissions, live edits, image uploads, presence, chat, microphone consent, calls, transcripts and summaries. |
| My Day | Edit moods, history, templates, sticker positions, photos, music, location and updates. Reopen past days, restore versions and test weekly stories and soft deletion on disposable entries. |
| Social | Verify requests, cancellation, acceptance, friends-only posts, notifications, comments, reactions, filtering and visible-post playback with friend and nonfriend accounts. |
| Shared | Sign in, sign out, check username uniqueness, profile and email verification. Test mobile keyboard, back navigation and desktop layouts. Confirm a private note never appears in a shared postcard. |
| Demos | Open both in a fresh tab, edit and reload. Verify simulated invites and calls. Demo sessions do not sync between tabs. |

Run npm run test:regression and npm test -- tests/products.test.ts. Test builds on the preview branch. A successful build alone does not certify two-device behavior.

## Phase 3 — independent hosting

1. Create two Vercel projects from the verified revision. Set NEXT_PUBLIC_NOTESTUFF_PRODUCT to notes or myday before building. With no setting the combined entry stays intact.
2. Reserve and verify each hostname. Configure allowed Supabase return URLs for registration and email changes. Use the same accounts. Separate origins may require a new login.
3. Point cross-app links to the verified Notes origin. Keep old access modes, old links and the original domain available. Migrate unsaved local drafts separately or save them on their original device before changing origins.
4. Move remaining product-specific state out of the shared shell in small tested changes. Keep only shared identity, permissions and integration contracts common. Roll out independently after both account and mobile checks pass.

## Rollback

Keep / and /demo available throughout the rollout. If either new app fails, direct users back to those URLs and redeploy the baseline revision. Revert only split changes when later work exists. No database rollback is needed for this release. A code rollback does not reverse user edits. Keep the combined app until user acceptance and successful authenticated checks.

## Verification log · 17 December 2026

- Extracted Notes library loading and tagging, My Day history and stories, and Social loading, playback and reactions into product modules. The common shell still coordinates identity, routing and cross-app sharing.
- Ran tests/split-roles.sql with assertions enabled in a single rolled-back transaction. Three temporary identities exercised assigned reader and editor access, nonmember visibility, shared chat, call signaling, accepted versus pending friendship, private journal visibility and soft deletion. An independent note survived the journal deletion. This does not test a live media stream.
- Release gate for new invitations — the current first-join flow takes the requested role from the link, and the membership insertion policy permits self-enrollment. Assigned reader restrictions passed. Do not treat an unsigned read-only link as an enforceable access boundary for a new recipient. Require server-issued grants bound to the note and role, keep existing memberships, and plan the transition for unclaimed links before independent rollout.
- Still required — concurrent editing on two devices, real call audio, transcription, private email delivery, permission migration and independent hosting approval. Keep the combined fallback available.
