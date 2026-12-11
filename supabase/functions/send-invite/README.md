# send-invite

Sends collaboration invite emails via Resend.

## Setup
1. Create a free account at https://resend.com and get an API key.
2. Set the secret:
   ```bash
   supabase secrets set RESEND_API_KEY=re_your_key
   # optional:
   supabase secrets set FROM_EMAIL="NoteStuff <invites@yourdomain.com>"
   ```
3. Deploy:
   ```bash
   supabase functions deploy send-invite
   ```

Until this is deployed, the app still records the invite in `note_invites` and shows a message if the email send fails.
