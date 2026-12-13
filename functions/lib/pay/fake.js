// A pretend payment company for local dev and the automated checks (DEV_MODE only; refused elsewhere by pay/index.js).
// Its "payment page" is /api/dev/pay, where Pay or Cancel is pressed. Webhooks carry x-fake-signature = sha256('fake:' + body).
import { sha256 } from '../util.js';

async function table(env) {
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS dev_payments (ref TEXT PRIMARY KEY, order_id TEXT, amount INTEGER,
    status TEXT, payment_ref TEXT, success TEXT, cancel TEXT)`).run();
}

export const fake = {
  name: 'fake',
  isTest: () => true,

  async createCheckout(env, order, urls) {
    await table(env);
    const ref = 'fake_' + order.id;
    await env.DB.prepare('INSERT INTO dev_payments (ref, order_id, amount, status, success, cancel) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(ref, order.id, order.amount, 'open', urls.success, urls.cancel).run();
    return { url: new URL(urls.success).origin + '/api/dev/pay?ref=' + encodeURIComponent(ref), ref };
  },

  async getPayment(env, ref) {
    await table(env);
    const p = await env.DB.prepare('SELECT * FROM dev_payments WHERE ref = ?').bind(ref).first();
    if (!p) return { status: 'expired' };
    return { status: p.status === 'paid' ? 'paid' : p.status === 'cancelled' ? 'expired' : 'open', orderId: p.order_id, paymentRef: p.payment_ref, amount: p.amount };
  },

  async readWebhook(env, request) {
    const body = await request.text();
    if (request.headers.get('x-fake-signature') !== (await sha256('fake:' + body))) throw new Error('bad signature');
    const e = JSON.parse(body);
    return { type: e.type, orderId: e.orderId, ref: e.ref, paymentRef: e.paymentRef, amount: e.amount };
  },
};
