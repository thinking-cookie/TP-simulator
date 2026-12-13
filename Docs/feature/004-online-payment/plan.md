# Plan: Online payment for plans

- **Spec:** [spec.md](spec.md)
- **Status:** Approved
- **Updated:** 2026-12-10
- **Branch:** `feat/004-online-payment`, from `feat/001-subscription-access` (after its "What's new" work is committed). Merges into `main` only on the owner's go-ahead.

## Approach
Payment lives on the access server (feature 001), behind a small **payment-provider adapter**. Everything that is about *our* business stays in provider-neutral code:
- orders;
- issuing or extending tokens;
- signing the device in;
- emails and the owner page.

Only the adapter knows Stripe. To move to HitPay (or anything else) later, we add one adapter file and change one setting.

**The flow:**
1. On the sign-in page (and from the game's lock screen, which links there), the learner picks a plan and confirms their email.
2. Our server creates a **pending order** with the price from our own plan list. The adapter turns it into a hosted payment page: Stripe Checkout, with card (plus Apple Pay and Google Pay) and PayNow, in SGD.
3. The learner pays on that page.
4. Stripe tells our server the payment is done (**webhook**). The server checks the amount against the order and then **fulfils** it. In one database transaction, fulfilment:
   - marks the order paid (only if it was still pending, so a repeated message does nothing);
   - issues a new token, or extends the email's existing token.
   It then emails the login link.
5. The learner lands on a new "payment received" page. Their browser holds a short-lived signed cookie naming their order. The page asks the server for the order:
   - if the webhook hasn't arrived yet, the server asks the adapter for the payment status and fulfils it itself;
   - when paid, it signs this device in and shows the end date and "Start practising".

**Renewal by email:** tokens now remember the buyer's email. A purchase with an email that already has an active or ended (not turned-off) token adds the days to it: from its end date, or from now if it has ended.

**Refund:** a refund made in Stripe's dashboard comes back as a webhook. The order becomes "refunded", its days are taken off the token, and the token is turned off if no paid time is left.

**Switch:** `PAYMENTS = "1"` (plain variable) turns online payment on. Then Buy buttons replace "Message us on TikTok", and plans show even when `SHOW_PLANS = "0"`. With it off, everything behaves as today.

**Game page (`index.html`):** only the **Access** script changes. On the lock screen, each plan gets a Buy button that opens `/start?buy=<plan>`. A paid learner's status line gets a "Renew" link to the same place. The game engine is untouched.

## Changes
**Server:**

| Area | Change |
|---|---|
| `functions/lib/plans.js` | Each plan gets `amount` in cents (`990`, `1990`, `3990`) and `currency: 'sgd'`. The price text is made from `amount`, so the shown price and the charged price can't differ (AC15). |
| `schema.sql` + `migrations/0003_orders.sql` | `tokens` gets `email_key`, `email` (buyer, for renewal; empty for hand-issued tokens). New `orders`: `id` (random), `email_key`, `email`, `plan_id`, `days`, `amount`, `currency`, `provider`, `provider_ref` (checkout id), `payment_ref` (for refunds), `status` (`pending` / `paid` / `refunded` / `expired`), `token_code`, `renewal` (0/1), `test` (0/1), `created_at`, `paid_at`, `refunded_at`. Index on `provider_ref`, `payment_ref`, `email_key`. |
| New `functions/lib/pay/index.js` | **The adapter boundary.** `provider(env)` returns the adapter named by `PAY_PROVIDER` (default `stripe`). Every adapter has the same four functions: `createCheckout(env, order, urls)` → `{ url, ref, test }`; `readWebhook(env, request)` → a verified event `{ type: 'paid' \| 'refunded' \| 'ignore', ref, paymentRef, amount }` (throws on a bad signature); `getPayment(env, ref)` → `{ status, paymentRef, amount }`; `name`. |
| New `functions/lib/pay/stripe.js` | Stripe over its REST API with `fetch` (no SDK, so it runs on Workers): Checkout Session in `payment` mode, `allowed_payment_method_types[]=card,paynow` (Stripe renamed it in its 2026-09-30 API; the old name is refused), `currency=sgd`, `client_reference_id` = order id, `customer_email`, success and cancel URLs, `expires_at` 30 min. Webhook signature checked with `STRIPE_WEBHOOK_SECRET` (HMAC-SHA256, 5-minute tolerance). Events: `checkout.session.completed` and `…async_payment_succeeded` (PayNow) → `paid` once `payment_status` is `paid`; `charge.refunded` → `refunded`; anything else → `ignore`. `test` = the key starts with `sk_test_`. |
| New `functions/lib/pay/fake.js` | Local and automated checks only (refuses unless `DEV_MODE = 1`). Its checkout URL is `/api/dev/pay?order=…`, a dev page with "Pay" and "Cancel"; webhooks are signed with a dev secret. Lets the checks run the whole flow without Stripe. |
| New `functions/lib/orders.js` | Provider-neutral core: `createOrder`, `fulfil(env, orderRef, payment)` (one D1 batch, guarded by `status = 'pending'`, amount must match: AC8, AC9), `refund(env, paymentRef)`, the token issue/extend rule, and the purchase email. Uses `tokenCode`/`shortId` from `util.js`, like `/api/admin/issue`. |
| New `functions/api/checkout.js` | `POST { plan, email }`: payments on, plan known, email valid (the same checks as sign-up: normalising, throwaway domains, a domain that takes mail), 10 an hour per IP. Creates the order, calls `createCheckout`, sets the `tp_order` cookie (signed, 2 hours), returns `{ url }`. |
| New `functions/api/checkout/status.js` | `GET`: reads `tp_order`. Pending → `getPayment` → `fulfil` if paid. Paid → binds this device to the token (the same atomic device rule as `/api/login`, 2 devices) and sets the paid session → `{ status, expires, renewal, test }`. Expired or cancelled → `{ status }`. |
| New `functions/api/pay/[provider].js` | `POST /api/pay/stripe` (the webhook URL given to Stripe). It picks the adapter from the path, verifies the event, calls `fulfil` or `refund`, and answers 200 (400 on a bad signature). Not same-origin by nature; signature only. |
| `functions/api/me.js`, `lib/access.js` | `/api/me` also returns the account's own email (the trial email or the token's buyer email), to fill the email in for buying or renewing (AC6a, AC6c). Only the signed-in browser gets it. |
| `functions/api/plans.js` | Returns `buy: true` when `PAYMENTS = "1"` (and then `showPlans: true`), plus `testPayments` when the adapter is in test mode. |
| `functions/lib/mail.js` | `sendPurchaseEmail(env, order, token)`: new or renewal, plan, amount, end date, login link, token, "works on up to 2 devices", and "TEST PAYMENT" in test mode. DEV_MODE stores it in `dev_mail` as today. |
| `functions/api/admin/orders.js` | `GET`: latest 200 orders with token code, renewal, status, test flag. |
| `functions/api/dev/pay.js` | DEV_MODE only: the fake provider's pay and cancel page. |
| `wrangler.toml` | `PAYMENTS` (`"0"` in production until the owner switches it on; `"1"` in preview) and `PAY_PROVIDER = "stripe"`. Secrets in Cloudflare: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`: test keys on preview, live keys on production. |

**Pages:**

| Area | Change |
|---|---|
| `start.html` | When `buy` is on: each plan is a button. Tap → a short "Your email" step (filled from `/api/me` when signed in; a "Pay S$19.90" button) → `POST /api/checkout` → go to the payment page. `?buy=<plan>` opens that step straight away (from the game). `?r=cancelled` shows "Payment cancelled. Nothing was charged." In test mode a "Test payments: no real money" note shows. |
| New `paid.html` (`/paid`) | "Checking your payment…" → asks `/api/checkout/status` every 2 s for up to 60 s → "Payment received" with the plan, end date (and "renewed" when it was), the email it was sent to, and a **Start practising** button. Still pending after 60 s (PayNow can lag) → "We'll email your login link as soon as the payment is confirmed." |
| `index.html` · Access script | Lock screen: when `buy` is on, each plan row is a link to `/start?buy=<id>` and the TikTok button is hidden. Paid status line: a "Renew" link to `/start?buy`. Nothing changes in test mode or when opened as a file. |
| `admin.html` | New **Orders** section: time, plan, amount, email, token (searchable in the token list), New/Renewal, Paid/Refunded, Test. Hand-issuing tokens stays (AC12). |
| `scripts/build-site.mjs` | Publish `paid.html`. |

## State, settings and test hooks
- **New fields on `S`:** none. The game engine is untouched.
- **New `localStorage` keys:** none.
- **New cookie:** `tp_order` (HttpOnly, signed, 2 hours): which order this browser is paying for, so only that browser is signed in by `/paid`.
- **`window.__tp`:** unchanged.
- **New settings:** `PAYMENTS` and `PAY_PROVIDER` (plain); `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` (secrets).

## Checks
Server checks (`tests/server.mjs`, with `PAYMENTS=1 PAY_PROVIDER=fake` bindings) run the full flow through the fake adapter. Stripe's own code is checked with signed sample events.

| AC | Check |
|---|---|
| AC1 | server: `/api/plans` has `buy: true` with payments on. Browser (stubbed API): sign-in page shows Buy buttons and no TikTok line; lock screen rows link to `/start?buy=…`. With payments off, both as today. |
| AC2 | server: `/api/checkout` returns the adapter's URL; the Stripe adapter's request asks for card + PayNow in SGD with the order id and amount (adapter checked against a stub `fetch`) |
| AC3 | server: pay through the fake page → `/api/checkout/status` gives `paid` with the end date and signs the device in (the game is served). Browser: `/paid` shows "Payment received" and "Start practising". |
| AC4, AC6d | server: dev mail has the plan, amount, end date, login link, token; a renewal's says renewal and the new date |
| AC5 | server: fake Cancel → order not paid, no token, `/start?r=cancelled` message |
| AC6, AC6b | server: new token expires at paid time + days; a second purchase with the same email (other case, Gmail dots) extends the same token from its end date; after expiry, from now; a turned-off token → a new token |
| AC6a, AC6c | server: `/api/me` gives the trial's or token's email. Browser: the email step is filled in. |
| AC7 | server: webhook alone (no `/paid` visit) issues and emails the token |
| AC8 | server: the same paid webhook sent 3 times, and in parallel with `/paid`, gives one token and one email |
| AC9 | server: `/paid` with no order cookie, a forged cookie, or an unpaid order gives nothing; a paid event whose amount differs from the order is refused; a Stripe event with a wrong signature gets 400 and changes nothing |
| AC10 | server: `/api/admin/orders` lists orders, newest first, with token and renewal; 401 without admin. Browser (stubbed API): the Orders section renders. |
| AC11 | server: a refund event marks the order refunded and takes its days off the token; a token with no paid days left is turned off |
| AC12 | existing admin issue checks still pass |
| AC13 | browser: iPhone 13, sign-in page buy step and `/paid`: no sideways scroll, buttons reachable |
| AC14 | server: the fake adapter refuses without DEV_MODE; `test` flag set in test mode; test note shown on `/start` and `/paid`, and in the email |
| AC15 | server: the order and the checkout amount come from `plans.js`; a `plan` or `amount` sent by the browser other than a plan id is ignored or refused |
| AC16 | all order, token and email checks run through the fake adapter, so the core is shown to work with any adapter that implements the four functions |

## Project rules gate
- [ ] Still one file, no build step, no framework, no backend. **Not ticked**, as in features 001 and 002: the game stays one file, but payments need the access server, and Stripe is a new outside service.
- [x] Collision mask stays the single source of truth for kerbs. Untouched.
- [x] All scoring goes through `addDemerit`; penalties-off and practice mode handled. No scoring change.
- [x] Simulation and rendering kept separate. Engine untouched.
- [x] `window.__tp` hooks still work, and are absent without `?test=1`. Unchanged.
- [x] Test mode sends nothing to the Google Form. Unchanged, and test mode calls no payment API.
- [x] Modal popups pause the game and block keys reaching the car. No new popup in the game: Buy leaves the game for `/start`.
- [x] Works on phones: no horizontal scroll, controls reachable on an iPhone 13 viewport. Checked (AC13).
- [x] Scoring changes also update README tables, controls popup / Fault rules card. No scoring change.
- [x] Dated, plain-language `CHANGELOG.md` entry, under "Unreleased" until it goes live.

## Risks and alternatives
- **Money is real.** Production stays on `PAYMENTS = "0"` with no live keys until the owner has done a full test-mode purchase, renewal and refund on the preview. Live keys are only set at the switch.
- **Webhook missed or late.** `/paid` asks Stripe directly, so a sale never depends on the webhook alone. Stripe also retries webhooks for 3 days. A paid order stuck as pending shows in the Orders list.
- **PayNow can confirm late.** The `async_payment_succeeded` event covers it, and `/paid` explains that the email follows.
- **Partial refunds** are treated as full ones (all of the order's days are removed). This is rare for a S$10–40 plan; the owner can extend the token by hand if needed.
- **Renewal by email is trust-on-email.** Someone who knows another learner's email could add paid days to that learner's token. That gives them nothing: the token and login link go only to that email, and they can't sign in with it.
- **Stripe account checks.** Stripe may ask the owner for business details, and PayNow must be turned on in the Stripe dashboard. That's owner setup work, listed in tasks.
- **Rejected: Stripe Payment Links** (no code). Payment Links can't fill in the email, can't extend an existing token, and the token would still be issued by hand without a webhook.
- **Rejected: the Stripe SDK.** It is large and not made for Workers; the four REST calls we need are simple with `fetch`.
- **Moving to HitPay later:** HitPay has the same shape: create a payment request with an amount, a reference and a redirect URL, then an HMAC-signed webhook. A `hitpay.js` adapter implementing the four functions, plus `PAY_PROVIDER = "hitpay"`, is the whole change. Its webhook URL would be `/api/pay/hitpay`.
- **Fees:** see [running costs](../../running-costs.md#payment-fees-if-we-take-payments-online).
