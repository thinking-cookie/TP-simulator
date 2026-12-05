// Sends the sign-up email (6-digit code + backup link) through Resend.
// In local dev (DEV_MODE) nothing is sent: the email is stored in a dev_mail table that /api/dev/lastmail reads.

const FROM_NAME = 'TP Circuit Trainer';

function html(code, link) {
  return `<!doctype html><html><body style="margin:0;padding:24px;background:#f4f5f7;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#16181b">
<div style="max-width:420px;margin:0 auto;background:#fff;border-radius:10px;padding:24px">
<h1 style="font-size:20px;margin:0 0 12px">Your free drives are ready</h1>
<p style="margin:0 0 16px;font-size:15px;line-height:1.5">Type this code on the TP Circuit Trainer page:</p>
<p style="font-size:34px;font-weight:700;letter-spacing:6px;margin:0 0 16px;text-align:center">${code}</p>
<p style="margin:0 0 16px;font-size:14px;line-height:1.5;color:#555">Not on that page any more? <a href="${link}" style="color:#0a66c2">Open the trainer here</a>.</p>
<p style="margin:0;font-size:12px;color:#888">The code works for 30 minutes. If you didn't ask for this, ignore this email.</p>
</div></body></html>`;
}
const text = (code, link) => `Your TP Circuit Trainer code: ${code}\n\nType it on the page, or open: ${link}\n\nThe code works for 30 minutes. If you didn't ask for this, ignore this email.`;

// Returns true if sent (or stored in dev).
export async function sendSignupEmail(env, to, code, linkSecret, origin) {
  const link = `${origin}/confirm?l=${linkSecret}`;
  if (env.DEV_MODE === '1') {
    await env.DB.prepare('CREATE TABLE IF NOT EXISTS dev_mail (email TEXT, code TEXT, link TEXT, at INTEGER)').run();
    await env.DB.prepare('INSERT INTO dev_mail (email, code, link, at) VALUES (?, ?, ?, ?)').bind(to, code, linkSecret, Date.now()).run();
    return true;
  }
  if (!env.RESEND_API_KEY || !env.MAIL_FROM) {
    console.error('mail: not configured', { hasKey: !!env.RESEND_API_KEY, hasFrom: !!env.MAIL_FROM });
    return false;
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: `${FROM_NAME} <${env.MAIL_FROM}>`, to: [to], subject: `${code} is your TP Circuit Trainer code`, html: html(code, link), text: text(code, link) }),
  });
  if (!res.ok) console.error('mail: Resend refused', res.status, (await res.text()).slice(0, 300));
  return res.ok;
}
