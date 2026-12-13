// POST /api/checkout { plan, email } → { url } of the payment company's page for this plan (feature 004).
// The price comes from plans.js; the browser only names the plan. Sets tp_order (signed, 2 hours) so /paid can sign
// in this browser once the payment is confirmed.
// 400 { reason: 'plan' | 'invalid' | 'disposable' | 'no-domain' }   404 { reason: 'off' }   429 { reason: 'wait' }   502 { reason: 'busy' }
import { json, readJson, now, clientIp, sameOrigin, withCookies } from '../lib/util.js';
import { normaliseEmail, emailKey, isDisposable, domainTakesMail } from '../lib/email.js';
import { hit } from '../lib/ratelimit.js';
import { planById } from '../lib/plans.js';
import { sign, cookie } from '../lib/cookies.js';
import { provider, paymentsOn } from '../lib/pay/index.js';
import { createOrder, setCheckoutRef } from '../lib/orders.js';

export const ORDER_COOKIE = 'tp_order', ORDER_LIFE = 2 * 3600e3;

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ ok: false, reason: 'origin' }, 403);
  if (!paymentsOn(env)) return json({ ok: false, reason: 'off' }, 404);
  const t = now(request, env), b = await readJson(request);
  const plan = planById(String(b.plan || ''));
  if (!plan) return json({ ok: false, reason: 'plan' }, 400);
  const email = normaliseEmail(b.email);
  if (!email) return json({ ok: false, reason: 'invalid' }, 400);
  if (isDisposable(email)) return json({ ok: false, reason: 'disposable' }, 400);
  const ip = clientIp(request, env);
  if (ip && !(await hit(env, 'checkout-ip:' + ip, 10, 3600e3, t))) return json({ ok: false, reason: 'wait' }, 429);
  if (!(await domainTakesMail(email, env))) return json({ ok: false, reason: 'no-domain' }, 400);

  let pay, order, checkout, orderCookie;
  try {
    pay = provider(env);
    order = await createOrder(env, { email, emailKey: await emailKey(email), planId: plan.id, provider: pay.name, test: pay.isTest(env), t });
    const origin = new URL(request.url).origin;
    checkout = await pay.createCheckout(env, order, { success: origin + '/paid', cancel: `${origin}/start?r=cancelled&buy=${plan.id}` });
    await setCheckoutRef(env, order.id, checkout.ref);
    orderCookie = cookie(ORDER_COOKIE, await sign(env, { k: 'order', o: order.id, exp: t + ORDER_LIFE }), { maxAge: ORDER_LIFE / 1000 });
  } catch (e) {
    console.error('checkout: failed', e.message);
    return json({ ok: false, reason: 'busy' }, 502);
  }
  return withCookies(json({ ok: true, url: checkout.url }), [orderCookie]);
}
