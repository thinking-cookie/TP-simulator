// Payment-provider adapters (feature 004). This file is the only place that knows which payment company is used.
// Everything else (orders, tokens, sign-in, emails, /admin) is provider-neutral and lives in ../orders.js.
//
// Every adapter is an object with:
//   name                                   'stripe', 'fake', ...
//   isTest(env)                            true when payments are in the company's test mode (no real money)
//   createCheckout(env, order, urls)       → { url, ref }   a hosted payment page for one order
//        order: { id, email, amount, currency, planName }   urls: { success, cancel }
//   getPayment(env, ref)                   → { status: 'paid' | 'open' | 'expired', orderId, paymentRef, amount }
//   readWebhook(env, request)              → { type: 'paid' | 'refunded' | 'ignore', orderId, ref, paymentRef, amount }
//        throws if the request is not genuinely from the payment company (bad or old signature)
//
// To add a company (e.g. HitPay): write pay/hitpay.js with the same functions, add it to ADAPTERS,
// set PAY_PROVIDER = "hitpay" and point its webhook at /api/pay/hitpay.
import { stripe } from './stripe.js';
import { fake } from './fake.js';

const ADAPTERS = { stripe, fake };

// An adapter by name. The fake one exists only in local dev and the automated checks.
export function adapter(name, env) {
  const a = ADAPTERS[name];
  if (!a) return null;
  if (a === fake && env.DEV_MODE !== '1') return null;
  return a;
}

// The adapter used for new checkouts (PAY_PROVIDER, default stripe). Throws if it can't be used here.
export function provider(env) {
  const a = adapter(env.PAY_PROVIDER || 'stripe', env);
  if (!a) throw new Error(`payment provider "${env.PAY_PROVIDER}" is not available`);
  return a;
}

export const paymentsOn = (env) => env.PAYMENTS === '1';
