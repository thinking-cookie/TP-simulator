// GET /api/checkout/status → the order this browser is paying for (from its tp_order cookie), feature 004.
// { status: 'none' }                        no order cookie (or not valid)
// { status: 'open' | 'expired', ... }       not paid (yet)
// { status: 'paid', expires, renewal, email, plan, test, signedIn }   paid: this browser is signed in with the token
// If the payment company's message hasn't arrived yet, the payment is checked with the company here and fulfilled.
import { json, now, withCookies } from '../../lib/util.js';
import { readCookies, verify } from '../../lib/cookies.js';
import { bindDevice, DEVICE } from '../../lib/access.js';
import { adapter } from '../../lib/pay/index.js';
import { getOrder, fulfil } from '../../lib/orders.js';
import { planById } from '../../lib/plans.js';
import { ORDER_COOKIE } from '../checkout.js';

export async function onRequestGet({ request, env }) {
  const t = now(request, env), cookies = readCookies(request);
  const v = await verify(env, cookies[ORDER_COOKIE]);
  if (!v || v.k !== 'order' || !(v.exp > t)) return json({ status: 'none' });
  let order = await getOrder(env, v.o);
  if (!order) return json({ status: 'none' });

  if (order.status === 'pending') {
    try {
      const pay = adapter(order.provider, env);
      const p = pay && order.provider_ref ? await pay.getPayment(env, order.provider_ref) : null;
      if (p && p.status === 'paid' && (!p.orderId || p.orderId === order.id)) {
        order = (await fulfil(env, order.id, { amount: p.amount, paymentRef: p.paymentRef }, t, new URL(request.url).origin)).order || order;
      } else if (p && p.status === 'expired') {
        await env.DB.prepare(`UPDATE orders SET status = 'expired' WHERE id = ? AND status = 'pending'`).bind(order.id).run();
        return json({ status: 'expired', test: !!order.test });
      }
    } catch (e) { console.error('checkout/status: payment check failed', e.message); }
  }
  const plan = planById(order.plan_id);
  const base = { email: order.email, plan: plan ? plan.name : order.plan_id, test: !!order.test };
  if (order.status === 'expired') return json({ status: 'expired', ...base });
  if (order.status !== 'paid') return json({ status: order.status === 'refunded' ? 'refunded' : 'open', ...base });

  const tok = await env.DB.prepare('SELECT code, expires_at, revoked FROM tokens WHERE code = ?').bind(order.token_code).first();
  const paid = { status: 'paid', ...base, renewal: !!order.renewal, expires: tok ? tok.expires_at : null };
  if (!tok || tok.revoked || t >= tok.expires_at) return json({ ...paid, signedIn: false });
  let signIn = null;
  try { signIn = await bindDevice(env, cookies[DEVICE], tok.code, tok.expires_at, t); }
  catch (e) { console.error('checkout/status: cannot sign session', e.message); }
  if (!signIn) return json({ ...paid, signedIn: false, reason: 'device-limit' });
  return withCookies(json({ ...paid, signedIn: true }), signIn);
}
