// Orders and what a payment buys (feature 004). Provider-neutral: payment companies are reached only through pay/index.js.
// Rules:
//  - The price comes from plans.js; a payment is only accepted if its amount equals the order's.
//  - One order is fulfilled once: the order moves pending → paid in the same database transaction that issues or
//    extends the token, guarded by status = 'pending' (a repeated webhook or a parallel /paid visit changes nothing).
//  - Renewal by email: a paid order whose email already has a token that isn't turned off extends that token,
//    from its end date if still active, or from the payment time if it has ended. Otherwise a new token is issued.
//  - A refund marks the order refunded and takes its days off the token; with no paid time left the token is turned off.
import { tokenCode, shortId, secret, DAY } from './util.js';
import { planById } from './plans.js';
import { sendPurchaseEmail } from './mail.js';

export async function createOrder(env, { email, emailKey, planId, provider, test, t }) {
  const plan = planById(planId);
  if (!plan) return null;
  const order = { id: 'ord_' + secret(12), email_key: emailKey, email, plan_id: plan.id, days: plan.days, amount: plan.amount,
    currency: plan.currency, provider, test: test ? 1 : 0, created_at: t, planName: plan.name };
  await env.DB.prepare(`INSERT INTO orders (id, email_key, email, plan_id, days, amount, currency, provider, test, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).bind(order.id, emailKey, email, plan.id, plan.days, plan.amount, plan.currency, provider, order.test, t).run();
  return order;
}
export const setCheckoutRef = (env, orderId, ref) => env.DB.prepare('UPDATE orders SET provider_ref = ? WHERE id = ?').bind(ref, orderId).run();
export const getOrder = (env, id) => env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first();

// payment: { amount, paymentRef } as confirmed by the payment company.
// Returns { ok, order, won } — won is true only for the one call that fulfilled it (that call sends the email).
export async function fulfil(env, orderId, payment, t, origin) {
  let order = await getOrder(env, orderId);
  if (!order) return { ok: false, reason: 'unknown' };
  if (order.status !== 'pending') return { ok: order.status === 'paid', order, won: false };
  if (Number(payment.amount) !== order.amount) {
    console.error('orders: amount mismatch', orderId, payment.amount, order.amount);
    return { ok: false, reason: 'amount', order };
  }
  const tok = await env.DB.prepare(`SELECT code, expires_at FROM tokens WHERE email_key = ? AND email_key != '' AND revoked = 0
    ORDER BY expires_at DESC LIMIT 1`).bind(order.email_key).first();
  const markPaid = env.DB.prepare(`UPDATE orders SET status = 'paid', paid_at = ?, payment_ref = ?, token_code = ?, renewal = ?
    WHERE id = ? AND status = 'pending'`);
  // changes() = rows changed by the statement before it in this transaction: the token is touched only if this call paid the order.
  let stmts;
  if (tok) {
    stmts = [markPaid.bind(t, payment.paymentRef || null, tok.code, 1, order.id),
      env.DB.prepare('UPDATE tokens SET expires_at = MAX(expires_at, ?) + ?, days = days + ? WHERE code = ? AND changes() = 1').bind(t, order.days * DAY, order.days, tok.code)];
  } else {
    const code = tokenCode(), id = shortId(), plan = planById(order.plan_id);
    stmts = [markPaid.bind(t, payment.paymentRef || null, code, 0, order.id),
      env.DB.prepare(`INSERT INTO tokens (code, id, plan, days, issued_at, expires_at, note, email_key, email)
        SELECT ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE changes() = 1`)
        .bind(code, id, plan ? plan.name : order.plan_id, order.days, t, t + order.days * DAY, 'Online: ' + order.email, order.email_key, order.email)];
  }
  const res = await env.DB.batch(stmts);
  const won = res[0].meta.changes === 1;
  order = await getOrder(env, orderId);
  if (won) {
    const token = await env.DB.prepare('SELECT code, expires_at FROM tokens WHERE code = ?').bind(order.token_code).first();
    try { await sendPurchaseEmail(env, order, token, origin); } catch (e) { console.error('orders: email failed', e.message); }
  }
  return { ok: order.status === 'paid', order, won };
}

// A refund reported by the payment company, found by its payment reference (or the order id).
export async function refund(env, { paymentRef, orderId }, t) {
  const order = orderId ? await getOrder(env, orderId)
    : paymentRef ? await env.DB.prepare('SELECT * FROM orders WHERE payment_ref = ?').bind(paymentRef).first() : null;
  if (!order || order.status !== 'paid') return { ok: false, order };
  await env.DB.batch([
    env.DB.prepare(`UPDATE orders SET status = 'refunded', refunded_at = ? WHERE id = ? AND status = 'paid'`).bind(t, order.id),
    env.DB.prepare(`UPDATE tokens SET expires_at = expires_at - ?1, revoked = CASE WHEN expires_at - ?1 <= ?2 THEN 1 ELSE revoked END
      WHERE code = ?3 AND changes() = 1`).bind(order.days * DAY, t, order.token_code),
  ]);
  return { ok: true, order: await getOrder(env, order.id) };
}
