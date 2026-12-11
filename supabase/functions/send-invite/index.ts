// Supabase Edge Function: send collaboration invite email
// Deploy: supabase functions deploy send-invite
// Secret: supabase secrets set RESEND_API_KEY=re_xxxx

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const FROM_EMAIL = Deno.env.get("FROM_EMAIL") || "NoteStuff <onboarding@resend.dev>";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      },
    });
  }

  try {
    const { email, link, noteTitle, invitedBy } = await req.json();
    if (!email || !link) {
      return new Response(JSON.stringify({ error: "email and link required" }), { status: 400 });
    }
    if (!RESEND_API_KEY) {
      return new Response(JSON.stringify({ error: "RESEND_API_KEY not configured" }), { status: 500 });
    }

    const subject = `You've been invited to collaborate on "${noteTitle || "a NoteStuff note"}"`;
    const html = `
      <div style="font-family: system-ui, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px;">
        <h2 style="color: #4f46e5;">NoteStuff</h2>
        <p>Hi,</p>
        <p><strong>${invitedBy || "Someone"}</strong> invited you to collaborate on a note${noteTitle ? `: <em>${noteTitle}</em>` : ""}.</p>
        <p style="margin: 24px 0;">
          <a href="${link}" style="background: #4f46e5; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; display: inline-block;">Open note</a>
        </p>
        <p style="color: #666; font-size: 14px;">Or copy this link:<br><a href="${link}">${link}</a></p>
        <p style="color: #999; font-size: 12px; margin-top: 32px;">You'll need to sign in (or create a free account) to view and edit.</p>
      </div>
    `;

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: FROM_EMAIL,
        to: [email],
        subject,
        html,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      return new Response(JSON.stringify({ error: data }), { status: res.status });
    }
    return new Response(JSON.stringify({ ok: true, id: data.id }), {
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500 });
  }
});
