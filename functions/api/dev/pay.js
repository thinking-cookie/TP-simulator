// /api/dev/pay?ref= → the fake payment company's page (DEV_MODE only, feature 004). Pay or Cancel, then back to the site.
// Pay only marks the payment paid (like a company whose message is late); the checks send webhooks themselves.
export async function onRequest({ request, env }) {
  if (env.DEV_MODE !== '1') return new Response('Not found', { status: 404 });
  const url = new URL(request.url), ref = url.searchParams.get('ref') || '';
  const p = await env.DB.prepare('SELECT * FROM dev_payments WHERE ref = ?').bind(ref).first().catch(() => null);
  if (!p) return new Response('Unknown payment', { status: 404 });
  if (request.method === 'POST') {
    const action = (await request.formData()).get('action');
    if (action === 'pay') {
      await env.DB.prepare(`UPDATE dev_payments SET status = 'paid', payment_ref = ? WHERE ref = ?`).bind('fakepi_' + p.order_id, ref).run();
      return Response.redirect(p.success, 303);
    }
    await env.DB.prepare(`UPDATE dev_payments SET status = 'cancelled' WHERE ref = ?`).bind(ref).run();
    return Response.redirect(p.cancel, 303);
  }
  const amount = 'S$' + (p.amount / 100).toFixed(2);
  return new Response(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Fake payment</title>
<body style="font-family:system-ui;max-width:360px;margin:40px auto;padding:0 16px">
<p style="background:#fff3cd;padding:8px;border-radius:6px">Test payment page (local dev only). No money.</p>
<h1 id="amount">${amount}</h1>
<form method="post"><button name="action" value="pay" id="pay" style="font-size:18px;padding:10px 20px">Pay</button>
<button name="action" value="cancel" id="cancel" style="font-size:18px;padding:10px 20px">Cancel</button></form></body>`,
    { headers: { 'content-type': 'text/html; charset=utf-8' } });
}
