# NoteStuff web

Next.js App Router, React, Konva and Supabase. Run npm ci and npm run dev with the project's Supabase configuration. Use separate browser profiles for separate users.

## Collaboration

- components/Canvas.tsx owns the editor. app/page.tsx remounts it per account and note to isolate undo history and drafts.
- lib/useCanvasSync.ts serializes reads and saves. After 350 ms without edits or 2 seconds of continuous drawing, a conditional update checks notes.updated_at. Every writer of canvas_data must change updated_at. A conflict reloads and rebases changes by object ID. Concurrent deletes take precedence and the last writer wins within one object. Remote changes reset snapshot undo history.
- lib/useNoteChat.ts reconciles saved inserts and message history by ID. Inserts require SELECT access to the returned row.
- lib/watchNote.ts sends content-free invalidations, listens for database changes and refreshes on reconnect, visibility and a four-second fallback timer. lib/useLivePreview.ts sends speculative object changes every 40 ms during edits on a random room stored in a non-shape canvas_data entry. Previews expire and never trigger a database save. This is a bearer room, so do not expose raw canvas_data outside authorized users. Revocation requires rotating the room. Row access depends on Supabase policies. Yjs is inactive.
- A saved empty canvas is authoritative. Browser drafts are not automatically replayed over saved shared content. Closing a tab before a save finishes can lose pending edits.

## Verification

Run npm run test:regression, npm test, node --test tests/collaboration.mjs (Node 22.18+), and npm run build.

Before release, use two authenticated accounts in separate profiles at desktop and phone widths. Verify a writer and owner can exchange text and images, add different shapes simultaneously, edit equal-length text, move and delete objects, clear the canvas, and refresh both clients. Disconnect and reconnect a client. Check read-only access, failed writes and switching between notes. Confirm database policies independently enforce membership and permissions.

My Notes stores folder paths and per-note assignments in the signed-in user's noteLibrary metadata. Intended for small libraries. New unsaved notes recover locally on the same browser and origin. Saved notes flush on background and in-app navigation. My Day writes are serialized and publish by source_id. Test with a fresh day, edit and unpublish before release.
