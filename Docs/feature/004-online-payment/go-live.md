# Going live with real payments (feature 004, T040 + T042)

- **Updated:** 2026-12-10
- **Order:** A → B → C → D → E. Real money only starts at step E4.
- **Never** paste a key or signing secret into a chat, a file or the repo. They go only into Stripe's dashboard and Cloudflare.

## A. Production database (T040) — DONE 2026-12-11
- What it adds: two empty columns on `tokens` (`email_key`, `email`) and a new `orders` table. Nothing existing changes. With `PAYMENTS = "0"` the live site doesn't use them.
- Checked 2026-12-10: production has no payment tables yet; it has 2 tokens and 2 trials.
- Restore point taken just before: `wrangler d1 time-travel restore tp-trainer --bookmark=0000000b-00000002-0000513d-1f945ba4ccd71a701d00c0198b67c273`. D1 also keeps 30 days of history, so any minute can be restored.
- Apply: `npx wrangler d1 execute tp-trainer --remote --file=migrations/0003_orders.sql --yes`

## B. Activate the Stripe account for real payments (owner, 1–3 days for Stripe's review)
1. In the Stripe dashboard, turn **Test mode off** and choose **Activate payments** (or **Complete your profile**).
2. Business type: **Individual / sole proprietor**, or your company with its **UEN**. Give your legal name and NRIC as asked, an address and a phone number.
3. Website: the address learners will use (for example `https://tp-simulator.app`). Stripe's reviewers look at it. Before submitting, make sure it shows:
   - what is sold (the trainer and its plans);
   - prices: in production the plan list shows once `PAYMENTS = "1"`, or set `SHOW_PLANS = "1"` for the review;
   - contact details: the privacy page has them;
   - a short refund and cancellation line. Stripe usually asks for one even if refunds are rare. One sentence is enough, for example "Each plan is a one-time payment that doesn't renew. If something isn't working, contact us and we'll sort it out or refund you." Say if you want it added to `/start` and the privacy page.
4. Product description: "Online practice simulator for the Singapore Traffic Police driving test circuit. Learners buy 1-week, 1-month or 3-month access."
5. **Bank account** for payouts: a Singapore bank account in your (or the business's) name, in SGD.
6. **Statement descriptor:** the name on the buyer's card statement, for example `TP TRAINER` (5–22 characters). This helps avoid "I don't recognise this charge" disputes.
7. Two-step verification on your Stripe login: turn it on.

## C. Live settings in Stripe (test mode OFF for all of these)
1. **PayNow:** Settings → Payments → **Payment methods** → turn on **PayNow** for live. Stripe may need a day to approve it. Cards, Apple Pay and Google Pay are on by default.
2. **Receipts (optional):** Settings → Customer emails → "Successful payments". Our own email already sends the token; turning this on adds Stripe's receipt as well.
3. **Live key: a restricted key is safer than the full secret key.**
   Developers → API keys → **Create restricted key**. Name it `tp-trainer site`. Give it only **Checkout Sessions: Write** and leave everything else at None. Create it and copy the key (`rk_live_…`).
   If the restricted key is too fiddly, the standard **Secret key** (`sk_live_…`) works too.
4. **Live webhook:** Developers → Webhooks → **Add endpoint** (or Add destination → Webhook endpoint).
   - URL: `https://<live site address>/api/pay/stripe`, for example `https://tp-simulator.app/api/pay/stripe`.
   - Events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `charge.refunded`.
   - Then copy its **Signing secret** (`whsec_…`). It is different from the test one.

## D. Cloudflare production secrets (owner)
Use the dashboard (Settings → environment selector **Production** → Variables and Secrets → Add → Secret) or, with the value on your clipboard, type one of these in Claude Code. Note there is no `--env`: these go to production.
```
! powershell -NoProfile -Command Get-Clipboard | npx wrangler pages secret put STRIPE_SECRET_KEY --project-name tp-trainer
! powershell -NoProfile -Command Get-Clipboard | npx wrangler pages secret put STRIPE_WEBHOOK_SECRET --project-name tp-trainer
```
Production must only ever hold **live** keys. Preview keeps the **test** keys.

## E. Switch on — DONE 2026-12-13 (real purchase and refund checked)
1. Merge the feature branches into `main` (production deploys from `main`). This needs the owner's go-ahead.
2. `wrangler.toml` `[vars]`: `PAYMENTS = "1"`. Commit and deploy.
3. Check: `/api/plans` gives `"buy": true, "testPayments": false`. `/start` shows Buy buttons with no "Test payments" note.
4. **One real purchase:** buy **1 week (S$9.90)** with your own card, then check:
   - the "Payment received" page;
   - the email;
   - the Orders list in `/admin`, which shows it with **no Test tag**.
5. Refund it in Stripe (live) → Payments → the payment → Refund. Check the order shows **Refunded** and the token is turned off. Stripe keeps its fee of about S$0.84.
6. If anything is wrong: set `PAYMENTS = "0"` and deploy. The site goes back to TikTok sales at once, and paid tokens keep working.

## Fees (live)
Cards 3.4% + S$0.50; PayNow 1.3%. A 1-month sale (S$19.90) nets about S$18.72 by card and S$19.64 by PayNow. See [running costs](../../running-costs.md#payment-fees-if-we-take-payments-online).
