// Stripe adapter (feature 004): Checkout Sessions over Stripe's REST API with fetch (no SDK, so it runs on Workers).
// Secrets: STRIPE_SECRET_KEY (sk_test_… on preview, sk_live_… on production) and STRIPE_WEBHOOK_SECRET (whsec_…).
// Webhook URL to set in the Stripe dashboard: https://<site>/api/pay/stripe, for the events
// checkout.session.completed, checkout.session.async_payment_succeeded, charge.refunded.
const API = 'https://api.stripe.com/v1';
const TOLERANCE = 300;   // seconds: webhook signatures older than 5 minutes are refused

function form(obj, prefix = '', out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}[${k}]` : k;
    if (v === undefined || v === null) continue;
    if (typeof v === 'object') form(v, key, out); else out.append(key, String(v));
  }
  return out;
}
async function call(env, method, path, params) {
  if (!env.STRIPE_SECRET_KEY) throw new Error('STRIPE_SECRET_KEY is not set');
  const res = await fetch(API + path, {
    method,
    headers: { authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, 'content-type': 'application/x-www-form-urlencoded' },
    body: params ? form(params).toString() : undefined,
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`stripe ${path}: ${res.status} ${(j.error && j.error.message) || ''}`);
  return j;
}

const enc = new TextEncoder();
async function hmacHex(secret, text) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(text)))].map(b => b.toString(16).padStart(2, '0')).join('');
}
function sameHex(a, b) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }

const fromSession = (s) => ({ orderId: s.client_reference_id, ref: s.id, paymentRef: s.payment_intent || null, amount: s.amount_total });

export const stripe = {
  name: 'stripe',
  isTest: (env) => /^(sk|rk)_test_/.test(String(env.STRIPE_SECRET_KEY || '')),   // secret or restricted test key

  async createCheckout(env, order, urls) {
    const s = await call(env, 'POST', '/checkout/sessions', {
      mode: 'payment',
      'allowed_payment_method_types[0]': 'card',   // Stripe API 2026-09-30: replaces payment_method_types
      'allowed_payment_method_types[1]': 'paynow',
      client_reference_id: order.id,
      customer_email: order.email,
      success_url: urls.success,
      cancel_url: urls.cancel,
      expires_at: Math.floor(Date.now() / 1000) + 30 * 60,
      metadata: { order_id: order.id },
      line_items: { 0: { quantity: 1, price_data: { currency: order.currency, unit_amount: order.amount, product_data: { name: `TP Circuit Trainer · ${order.planName}` } } } },
    });
    return { url: s.url, ref: s.id };
  },

  async getPayment(env, ref) {
    const s = await call(env, 'GET', '/checkout/sessions/' + encodeURIComponent(ref));
    const status = s.payment_status === 'paid' ? 'paid' : s.status === 'expired' ? 'expired' : 'open';
    return { status, ...fromSession(s) };
  },

  async readWebhook(env, request) {
    const body = await request.text(), header = request.headers.get('stripe-signature') || '';
    if (!env.STRIPE_WEBHOOK_SECRET) throw new Error('STRIPE_WEBHOOK_SECRET is not set');
    const parts = Object.fromEntries(header.split(',').map(p => p.split('=')).filter(p => p.length === 2 && p[0] === 't'));
    const sigs = header.split(',').map(p => p.split('=')).filter(p => p[0] === 'v1').map(p => p[1]);
    const ts = Number(parts.t);
    if (!ts || !sigs.length || Math.abs(Date.now() / 1000 - ts) > TOLERANCE) throw new Error('bad signature');
    const expected = await hmacHex(env.STRIPE_WEBHOOK_SECRET, `${ts}.${body}`);
    if (!sigs.some(s => sameHex(s, expected))) throw new Error('bad signature');
    const e = JSON.parse(body), o = (e.data && e.data.object) || {};
    if ((e.type === 'checkout.session.completed' || e.type === 'checkout.session.async_payment_succeeded') && o.payment_status === 'paid')
      return { type: 'paid', ...fromSession(o) };
    if (e.type === 'charge.refunded') return { type: 'refunded', orderId: null, ref: null, paymentRef: o.payment_intent, amount: o.amount_refunded };
    return { type: 'ignore' };
  },
};
