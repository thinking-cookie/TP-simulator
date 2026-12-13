# Tasks: Online payment for plans

- **Plan:** [plan.md](plan.md)
- **Updated:** 2026-12-10

Small, ordered steps. Each one leaves the game working. `[P]` marks a task that does not depend on the one before it. **[Owner]** marks a step only the owner can do.

**Branching:** all work on `feat/004-online-payment`, created from `feat/001-subscription-access` once its "What's new" work is committed. Nothing merges into `main` without the owner's go-ahead.

**Money safety:** production keeps `PAYMENTS = "0"` and gets no live Stripe keys until T042 is done.

## Setup
- [x] T001 (done 2026-12-10: commit 9dfb83d on feat/001-subscription-access) Commit the "What's new" work on `feat/001-subscription-access` (owner asks), then create `feat/004-online-payment` from it.
- [x] T002 [P] **[Owner]** Stripe account in **test mode**:
  - turn on PayNow (Settings → Payment methods);
  - copy the test secret key (`sk_test_…`).
  Set it as the preview secret `STRIPE_SECRET_KEY` in Cloudflare. Never paste it in chat.
- [x] T003 `schema.sql` + `migrations/0003_orders.sql`:
  - `tokens.email_key` and `tokens.email`;
  - the `orders` table and its indexes.
  Test the migration on a copy of the current schema, as for 0002. (AC6b, AC10)
- [x] T004 `wrangler.toml`: `PAYMENTS` (`"0"` production, `"1"` preview) and `PAY_PROVIDER = "stripe"`, with comments. `tests/server.mjs` and `npm run dev`: bindings `PAYMENTS=1 PAY_PROVIDER=fake` and a test `STRIPE_WEBHOOK_SECRET`. (AC1, AC14)

## Checks first (expected to fail until built)
- [x] T010 `tests/server.mjs`, buying with the fake adapter:
  - `/api/plans` has `buy` and amounts;
  - checkout returns the payment URL;
  - pay → `/api/checkout/status` gives `paid`, the end date and a signed-in device (the game is served);
  - Cancel → no token;
  - the purchase email in dev mail.
  (AC1–AC5, AC6, AC6d, AC15)
- [x] T011 `tests/server.mjs`, renewal and email:
  - `/api/me` returns the account's own email;
  - a second purchase with the same email (other case, Gmail dots) extends the same token from its end date;
  - after expiry it extends from now;
  - a turned-off token gets a new one;
  - the renewal email says so.
  (AC6a–AC6d)
- [x] T012 `tests/server.mjs`, reliability and safety:
  - the webhook alone issues and emails the token;
  - the same paid event 3 times, and in parallel with `/paid`, gives one token and one email;
  - no cookie, a forged cookie or an unpaid order gives nothing;
  - a wrong amount is refused;
  - a bad signature gets 400;
  - the fake adapter is refused without DEV_MODE.
  (AC7–AC9, AC14)
- [x] T013 `tests/server.mjs`, the Stripe adapter with a stub `fetch` and signed sample events:
  - the checkout request asks for card + PayNow, SGD, the order id and amount, and the email;
  - `completed` / `async_payment_succeeded` / `charge.refunded` map to paid / paid / refunded;
  - a wrong or old signature is refused.
  (AC2, AC9, AC16)
- [x] T014 `tests/server.mjs`, owner and refunds:
  - `/api/admin/orders` lists orders newest first, with token, renewal and status, and gives 401 without admin;
  - a refund event marks the order refunded and takes its days off the token;
  - with no paid days left, the token is turned off;
  - hand-issued tokens still work.
  (AC10–AC12)
- [x] T015 [P] `tests/checks.mjs`, with a stubbed API on a made-up origin, like the owner-page check:
  - sign-in page: Buy buttons and no TikTok line when `buy` is on, unchanged when off;
  - the email step is filled in from `/api/me`;
  - `?buy=30d` opens it;
  - `?r=cancelled` shows a message;
  - a test-payment note shows in test mode;
  - `/paid` shows "Payment received" and Start practising;
  - lock screen rows link to `/start?buy=…`, and the paid status line has a Renew link;
  - iPhone 13 has no sideways scroll and the buttons are reachable;
  - Orders section in `/admin`.
  (AC1, AC3, AC5, AC6a, AC6c, AC10, AC13, AC14)

## Build: server
- [x] T020 `functions/lib/plans.js`: an `amount` (in cents) and `currency` on each plan, with the price text made from `amount`. Check that `/admin`, `/start` and the lock screen still show the same prices. (AC15)
- [x] T021 `functions/lib/pay/index.js` (the adapter boundary) + `functions/lib/pay/fake.js` (DEV_MODE only) + `functions/api/dev/pay.js` (the fake pay/cancel page). (AC14, AC16)
- [x] T022 `functions/lib/orders.js`:
  - `createOrder`;
  - `fulfil`: one D1 batch, guarded by `pending`, with the amount check;
  - the issue-or-extend rule by email;
  - `refund`.
  `functions/lib/mail.js`: `sendPurchaseEmail` (new / renewal / test). (AC4, AC6–AC9, AC11)
- [x] T023 `functions/api/checkout.js`, `functions/api/checkout/status.js` (the `tp_order` cookie, device binding) and `functions/api/pay/[provider].js` (the webhook). `functions/api/plans.js`: `buy` and `testPayments`. `functions/api/me.js`: the account's email. T010–T012 and T014 pass. (AC1–AC9, AC11)
- [x] T024 `functions/lib/pay/stripe.js`: Checkout Session over REST, webhook signature, event mapping, `getPayment`, test flag. T013 passes. (AC2, AC9, AC14, AC16)
- [x] T025 `functions/api/admin/orders.js`. (AC10)

## Build: pages
- [x] T030 `start.html`:
  - Buy buttons;
  - the email step (filled in);
  - `?buy=`;
  - the cancelled message;
  - the test-payment note;
  - TikTok hidden when `buy` is on.
  (AC1, AC2, AC5, AC6a, AC6c, AC14)
- [x] T031 New `paid.html` (checking → received / still pending), added to `scripts/build-site.mjs`. (AC3, AC7, AC13, AC14)
- [x] T032 `index.html` · Access script only:
  - lock screen plan rows link to `/start?buy=<id>` when `buy` is on, with the TikTok button hidden;
  - a "Renew" link in the paid status line.
  Nothing changes in test mode or as a file. Run `npm run check`. (AC1, AC6c)
- [x] T033 `admin.html`: the Orders section. T015 passes. (AC10, AC12)

## Preview test (Stripe test mode, no real money)
- [x] T040 (2026-12-10: preview migrated and deployed with test keys + webhook; 2026-12-11: production database migrated on the owner's go-ahead, live site checked) Apply `migrations/0003_orders.sql` to `tp-trainer-preview` and `tp-trainer` (owner confirms the production one; harmless with payments off). Deploy the branch as its own preview. **[Owner]** In Stripe (test mode), add the webhook endpoint `https://feat-004-online-payment.tp-trainer.pages.dev/api/pay/stripe` for the events `checkout.session.completed`, `checkout.session.async_payment_succeeded` and `charge.refunded`, and set its signing secret as the preview secret `STRIPE_WEBHOOK_SECRET`. (AC1–AC16)
- [x] T041 (owner, 2026-12-10: all OK on the preview) **[Owner]** On the preview, on a phone, with Stripe test cards and test PayNow:
  - buy a plan → signed in → email received;
  - buy again with the same email → same token, later date;
  - pay and close the browser before returning → email still arrives;
  - refund in the Stripe dashboard → order "Refunded", token updated.
  (AC2–AC7, AC11, AC13)
- [x] T042 (2026-12-13: live keys + webhook set, merged into main (4645277), PAYMENTS = "1" deployed (c5a3964); owner's real S$9.90 purchase and refund OK: order refunded, token turned off), PAYMENTS = "1" deployed (c5a3964); live checkout accepted by Stripe; still to do: the owner's one real purchase and refund) **[Owner confirms]** Go live (step by step in [go-live.md](go-live.md)):
  - live keys and the webhook in Stripe live mode;
  - production secrets;
  - `PAYMENTS = "1"` in production `[vars]`;
  - deploy;
  - one real low-price purchase, refunded.
  Only after T041 and the feature 001 switch.

## Docs and release
- [x] T090 `CHANGELOG.md` entry under "Unreleased" (plain language: buy online with card or PayNow, instant access, renew with the same email); dated when it goes live.
- [x] T091 `CLAUDE.md`:
  - payments and the adapter boundary (how to add a provider);
  - `PAYMENTS` / `PAY_PROVIDER` and the Stripe secrets;
  - the webhook URL;
  - migration 0003.
  `Docs/running-costs.md`: online payments in use. README: how to buy. No controls or scoring change.
- [x] T099 (2026-12-10: 33/33 browser, 45/45 server; phone test in T041) `npm run check` and `npm run check:server` pass; play-test on desktop and a phone-sized viewport; tick the acceptance criteria in `spec.md` and set its Status to Approved.
