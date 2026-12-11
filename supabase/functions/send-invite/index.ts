// Supabase Edge Function: send collaboration invite via Supabase's built-in mailer
// Uses auth.admin.inviteUserByEmail — no Resend / custom SMTP required.
// Deploy: supabase functions deploy send-invite

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Content-Type": "application/json",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: cors });
  }

  try {
    const { email, link, noteTitle } = await req.json();
    if (!email || !link) {
      return new Response(JSON.stringify({ error: "email and link required" }), { status: 400, headers: cors });
    }

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // Sends the Auth "Invite user" email through Supabase's default mailer.
    // redirectTo lands them on the shared note after they accept.
    const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
      redirectTo: link,
      data: { note_title: noteTitle || "a note", share_link: link },
    });

    if (error) {
      // If the user already exists, invite fails — fall back to a magic link
      // so they still get an email with the note link.
      if (error.message?.toLowerCase().includes("already") || error.status === 422) {
        const { error: otpError } = await admin.auth.signInWithOtp({
          email,
          options: { emailRedirectTo: link, data: { note_title: noteTitle || "a note" } },
        });
        if (otpError) {
          return new Response(JSON.stringify({ error: otpError.message }), { status: 400, headers: cors });
        }
        return new Response(JSON.stringify({ ok: true, method: "magiclink" }), { headers: cors });
      }
      return new Response(JSON.stringify({ error: error.message }), { status: 400, headers: cors });
    }

    return new Response(JSON.stringify({ ok: true, method: "invite", user: data.user?.id }), { headers: cors });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: cors });
  }
});
