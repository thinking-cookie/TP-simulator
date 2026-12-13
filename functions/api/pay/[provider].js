// POST /api/pay/<provider> → the payment company's messages (webhooks), feature 004. For Stripe: /api/pay/stripe.
// Only messages with a valid signature count; the order is fulfilled (or refunded) by the provider-neutral orders.js.
// Answers 200 once handled (or ignored), 400 on a bad signature, 500 to make the company retry later.
import { json, now } from '../../lib/util.js';
import { adapter } from '../../lib/pay/index.js';
import { getOrder, fulfil, refund } from '../../lib/orders.js';

export async function onRequestPost({ request, env, params }) {
  const pay = adapter(String(params.provider || ''), env);
  if (!pay) return json({ ok: false }, 404);
  let e;
  try { e = await pay.readWebhook(env, request); }
  catch (err) { console.error(`pay/${pay.name}: refused`, err.message); return json({ ok: false, reason: 'signature' }, 400); }
  const t = now(request, env);
  try {
    if (e.type === 'paid') {
      const order = e.orderId ? await getOrder(env, e.orderId)
        : e.ref ? await env.DB.prepare('SELECT * FROM orders WHERE provider_ref = ?').bind(e.ref).first() : null;
      if (!order || order.provider !== pay.name) return json({ ok: true, ignored: 'unknown order' });
      const r = await fulfil(env, order.id, { amount: e.amount, paymentRef: e.paymentRef }, t, new URL(request.url).origin);
      return json({ ok: r.ok, reason: r.reason });
    }
    if (e.type === 'refunded') {
      const r = await refund(env, { paymentRef: e.paymentRef, orderId: e.orderId }, t);
      return json({ ok: r.ok });
    }
    return json({ ok: true, ignored: true });
  } catch (err) {
    console.error(`pay/${pay.name}: failed`, err.message);
    return json({ ok: false }, 500);
  }
}
