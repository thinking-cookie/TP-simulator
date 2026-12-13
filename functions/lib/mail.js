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

// ---- Feature 004: the purchase email (new token or renewal), sent once per paid order ----
const fmtDate = (ms) => new Date(ms).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Singapore' });
const escHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function purchaseEmail(order, token, origin) {
  const link = `${origin}/start?t=${token.code}`, money = 'S$' + (order.amount / 100).toFixed(2);
  const test = order.test ? 'TEST PAYMENT (no real money). ' : '';
  const plan = { '7d': '1 week', '30d': '1 month', '90d': '3 months' }[order.plan_id] || order.plan_id;
  const subject = `${test}${order.renewal ? 'Your TP Circuit Trainer access is renewed' : 'Your TP Circuit Trainer access is ready'}`;
  const lines = [
    order.renewal ? `Thanks for renewing. Your access now runs until ${fmtDate(token.expires_at)} (Singapore time).` : `Thanks for your purchase. Your access runs until ${fmtDate(token.expires_at)} (Singapore time).`,
    `Plan: ${plan} · Paid: ${money}`,
    `Your login link: ${link}`,
    `Token: ${token.code} (if the page asks for it)`,
    'Works on up to 2 devices, e.g. your phone and your computer.',
    order.renewal ? 'Devices already signed in carry on with the new date.' : '',
  ].filter(Boolean);
  const text = (test ? test + '\n\n' : '') + lines.join('\n\n');
  const html = `<!doctype html><html><body style="margin:0;padding:24px;background:#f4f5f7;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#16181b">
<div style="max-width:440px;margin:0 auto;background:#fff;border-radius:10px;padding:24px">
${test ? '<p style="margin:0 0 12px;padding:8px 10px;background:#fff3cd;border-radius:6px;font-size:13px"><b>Test payment</b>: no real money was taken.</p>' : ''}
<h1 style="font-size:20px;margin:0 0 12px">${order.renewal ? 'Access renewed' : 'Your access is ready'}</h1>
<p style="margin:0 0 12px;font-size:15px;line-height:1.5">${escHtml(lines[0])}</p>
<p style="margin:0 0 16px;font-size:14px;color:#555">${escHtml(lines[1])}</p>
<p style="margin:0 0 16px;text-align:center"><a href="${link}" style="display:inline-block;background:#f6c915;color:#16181b;font-weight:700;text-decoration:none;border-radius:8px;padding:12px 18px">Open the trainer</a></p>
<p style="margin:0 0 8px;font-size:14px">Token: <b style="letter-spacing:1px">${token.code}</b></p>
<p style="margin:0;font-size:13px;color:#555;line-height:1.5">Works on up to 2 devices, e.g. your phone and your computer.${order.renewal ? ' Devices already signed in carry on with the new date.' : ''}</p>
</div></body></html>`;
  return { subject, text, html };
}

export async function sendPurchaseEmail(env, order, token, origin) {
  const m = purchaseEmail(order, token, origin || 'https://tp-simulator.app');
  if (env.DEV_MODE === '1') {
    await env.DB.prepare('CREATE TABLE IF NOT EXISTS dev_purchase_mail (email TEXT, subject TEXT, text TEXT, token TEXT, renewal INTEGER, at INTEGER)').run();
    await env.DB.prepare('INSERT INTO dev_purchase_mail (email, subject, text, token, renewal, at) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(order.email, m.subject, m.text, token.code, order.renewal, Date.now()).run();
    return true;
  }
  if (!env.RESEND_API_KEY || !env.MAIL_FROM) { console.error('mail: not configured'); return false; }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: `${FROM_NAME} <${env.MAIL_FROM}>`, to: [order.email], subject: m.subject, html: m.html, text: m.text }),
  });
  if (!res.ok) console.error('mail: Resend refused purchase email', res.status, (await res.text()).slice(0, 300));
  return res.ok;
}
