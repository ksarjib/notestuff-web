# send-invite

Sends collaboration invites using **Supabase’s built-in mailer** (`auth.admin.inviteUserByEmail`).
No Resend or custom SMTP required.

## Deploy
```bash
supabase functions deploy send-invite
```

`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are provided automatically.

## Optional: customize the email
Supabase Dashboard → Authentication → Email Templates → **Invite user**

You can mention the note, for example:
```
You've been invited to collaborate on a NoteStuff note.
Follow the link to accept and open it.
```

The `redirectTo` is the shared note URL, so after they accept they land on the canvas.
