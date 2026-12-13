# Spec: Online payment for plans

- **ID:** 004-online-payment
- **Status:** Approved
- **Created:** 2026-12-10
- **Depends on:** [001-subscription-access-token](../001-subscription-access-token/spec.md) (plans, tokens, sign-in, lock screen, owner page).

## Problem
Today a learner whose free drives are used up has to message the owner on TikTok, pay, and wait for the owner to send a token by hand. Learners often decide to buy late at night or just before their test, so waiting loses sales and frustrates them; the owner also spends time on every sale.

## Who it is for
- **Learners** who have used their 10 free drives (or whose access ended) and want to keep practising now, mostly on phones.
- **The owner**, who wants sales to complete without them, and to see and manage paid orders.

## User stories
- As a learner, I want to pick a plan and pay on the site with a card or PayNow, so that I can keep practising straight away.
- As a learner, I want my login link by email as well as on screen, so that I can use it on my other device and find it again later.
- As a learner with access that is ending, I want to buy more time, so that I can keep practising without a gap.
- As the owner, I want every sale recorded with its token, so that I can answer questions, refund and turn tokens off.
- As the owner, I want to be able to change payment company later without rebuilding the sign-in and token parts.

## Acceptance criteria
**Buying**
- [x] AC1: Given online payment is switched on, then the lock screen ("free drives used", "access has ended") and the sign-in page show each plan with its price and a Buy button, in place of "Message us on TikTok". Given it is switched off, they behave as today.
- [x] AC2: Given a learner presses Buy, then they are taken to a secure payment page showing the plan name and price, where they can pay by card (including Apple Pay / Google Pay where the device offers them) or PayNow.
- [x] AC3: Given a payment that succeeds, then the learner comes back to the site and, within a few seconds, sees "Payment received", their access end date and a "Start practising" button; their device is signed in with no token to type.
- [x] AC4: Given a successful payment, then the learner gets an email with the plan, the amount paid, the access end date, the login link and the token, and a line saying the token works on up to 2 devices.
- [x] AC5: Given a learner who closes the payment page or whose payment fails, then they come back to the plans with a short message, no token is issued and nothing is charged.
- [x] AC6: A plan's days count from the moment the payment succeeds, the same as a token the owner issues. Each payment is one-time: nothing is charged again unless the learner buys again.

**Buying again (renewal, tied to the email)**
- [x] AC6a: Every purchase is linked to the buyer's email, which the learner gives (or confirms) before paying. If they are signed in with a free trial, their trial email is filled in.
- [x] AC6b: Given an email that already has a token from an earlier purchase, when the learner buys again with that email, then the days are added to that same token: from its current end date if it is still active, or from the payment time if it has ended. No new token; their signed-in devices keep working with the new end date.
- [x] AC6c: Given a learner signed in with a paid token, when they open the lock screen or the status line's renew option, then the email of that token is filled in, so renewing needs only the plan and the payment.
- [x] AC6d: The renewal email says it is a renewal and shows the new end date.

**Reliability**
- [x] AC7: Given a payment succeeds but the learner closes the browser before coming back, then the token is still issued and emailed.
- [x] AC8: One payment gives exactly one token, even if the payment company reports the same payment more than once.
- [x] AC9: A token is only issued for a payment the payment company confirms; opening the "payment received" page without paying, or changing the price or plan in the browser, gives nothing.

**Owner**
- [x] AC10: The owner page lists paid orders, newest first: time, plan, amount, the buyer's email, the token, whether it was new or a renewal, and its status (paid, refunded). The token from an order has the same actions as any other (copy link, extend, reset devices, turn off).
- [x] AC11: Given the owner refunds a payment with the payment company, then the order shows "refunded" and the days it bought are taken off its token; if no paid days are left, the token is turned off.
- [x] AC12: The owner can still issue tokens by hand from the owner page (for TikTok or cash sales and testers).

**General**
- [x] AC13: The buy flow, payment page and "payment received" screen work on an iPhone 13-sized screen with no horizontal scroll.
- [x] AC14: Test mode, the automated checks and local runs never take real money: they use the payment company's test mode, and a page or email always shows when it is a test payment.
- [x] AC15: Prices are taken from the site's plan list in one place; the payment page always charges the price shown on the site.
- [x] AC16: Moving to another payment company later changes only the payment part: plans, tokens, sign-in, emails and the owner page keep working unchanged.

## Scope
**In:** an on/off switch for online payment; a Buy button per plan on the lock screen and sign-in page; a hosted payment page (card and PayNow) from the payment company; automatic token, sign-in and email after payment; an orders list on the owner page; refunds turning tokens off; a test mode for payments.
**Out (not this feature):** discount codes, automatic renewal (subscriptions), GrabPay and other wallets, invoices with company details, payments in other currencies, refunds started from the owner page (the owner refunds in the payment company's dashboard), changing the plan prices themselves.

## Rules and scoring
None. Driving rules and demerits are unchanged.

## Platforms and settings
Desktop and phone. Not tied to a map or game setting: the buy flow is on the lock screen and the sign-in page.

## Open questions
None blocking.

## Clarifications
2026-12-10:
- **One-time payments:** each plan is paid once; access simply ends. To continue, the learner pays again (one-time), and it should be seamless with the same email, which also makes tracking easier. → AC6, AC6a–AC6d.
- **Buying again:** extends the same token (from its end date, or from now if it has ended), found by the buyer's email. → AC6b.
- **TikTok option:** when online payment is on, Buy buttons replace "Message us on TikTok"; when off, today's behaviour (including `SHOW_PLANS`). → AC1.
- **Methods:** card (with Apple Pay / Google Pay where offered) and PayNow. → AC2.
- **Payment company:** Stripe first, built so another gateway (for example HitPay) can replace it later with little change. → AC16. Fees: see [running costs](../../running-costs.md#payment-fees-if-we-take-payments-online).
- **Refunds (2026-12-10):** no refund policy or refund button for now; refunds are expected to be rare. A learner with a problem contacts the owner on TikTok or by email (the contact details on the privacy page), and the owner refunds case by case in Stripe's dashboard; AC11 then updates the token. A separate Contact page is not part of this feature.
