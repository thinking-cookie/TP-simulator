# Running costs: TP Simulator (tp-simulator.app)

- **Updated:** 2026-12-08 (payment fees added)
- **Prices:** in US dollars, checked on 2026-12-06 from each provider's pricing page, except payment fees (Singapore dollars, from comparison guides on 2026-12-08). Providers change prices, so check again before budgeting.

## Summary
**Today it costs about US$14 a year: only the domain.** Hosting, database, email and code storage are all on free plans that cover the expected number of learners at launch.

The first paid upgrade is **email (Resend Pro, US$20 a month)**. It becomes needed when sign-ups regularly reach about **50 a day**, because the free plan sends at most 100 emails a day. Three 1-week plan sales a month (S$9.90 each) cover it.

## What we pay for now
| Service | What it does | Plan | Cost |
|---|---|---|---|
| Cloudflare Registrar | The domain `tp-simulator.app` | Yearly | about **US$14.20 a year** at renewal |
| Cloudflare Pages + Functions | Hosts the site and the access server | Free | US$0 |
| Cloudflare D1 | Database: free trials, tokens, devices | Free | US$0 |
| Resend | Sends the sign-up code emails | Free | US$0 |
| GitHub | Code (public repo and private org repo), automated checks | Free | US$0 |
| Google Forms | Player feedback and session tracking | Free | US$0 |
| Payments | Learners pay the owner directly; the owner issues tokens | Manual | US$0 |
| **Total** | | | **about US$14 a year** |

## Free plan limits and when to upgrade
| Limit (free plan) | How many learners it covers | Upgrade when | Upgrade cost |
|---|---|---|---|
| Resend: **100 emails a day**, 3,000 a month | about 100 sign-ups a day, 3,000 a month | sign-ups regularly over **50 a day**, or near 3,000 a month | Resend Pro, **US$20 a month** (50,000 emails) |
| Cloudflare: 100,000 server requests a day | about 1,000 very active learners a day | requests regularly over 70,000 a day | Workers Paid, **US$5 a month** (also removes the database limits below) |
| D1: 100,000 rows written a day | about 4,000 new free trials a day | far away | included in Workers Paid |
| D1: 5 million rows read a day | over 100,000 learners a day | far away | included in Workers Paid |
| D1: 500 MB per database | about 500,000 learners in total | years away | included in Workers Paid (5 GB) |
| GitHub Actions on the private repo: US$12 of included compute a month | the automated checks on every push | checks start failing for lack of minutes | pay per minute, or run fewer checks |

The Cloudflare daily limits reset at 08:00 Singapore time. If the database limit is ever reached, paying learners keep playing (by design); only new free-trial drives pause until the reset.

### What one learner uses
Counted from the code:
- **A full free trial** (sign-up, 10 drives): one email, about 27 database queries, about 20 rows written, under 1 KB stored.
- **A paying learner:** one database read per drive and no writes; even 100 drives a day costs only about 200 reads.

## Cost by stage
| Stage | Sign-ups | Yearly cost |
|---|---|---|
| Launch | under 50 a day | about **US$14** (domain only) |
| Growing | 50 to about 1,600 a day | about **US$254** (domain + Resend Pro) |
| Large | more than about 1,000 active learners a day | about **US$314** (domain + Resend Pro + Workers Paid) |

## Possible future costs (not decided)
- **Online payments** (instead of the owner issuing tokens by hand): the payment provider takes a fee from each sale. See [Payment fees if we take payments online](#payment-fees-if-we-take-payments-online).
- **Automatic token emails** to buyers: more emails, so Resend Pro sooner.
- **More circuits or lessons:** no extra hosting cost; the game stays one file.

## Payment fees if we take payments online
Today learners pay the owner directly (for example a PayNow transfer) and the owner issues the token by hand, so there's no fee. Feature 004 adds online payment with Stripe (switched off in production until the owner turns it on); once on, the Stripe rates below apply. Taking payments on the site would let a learner pay and get the token straight away, but a payment provider takes a cut of every sale. None of them charge a monthly or setup fee.

Rates per successful payment, in Singapore dollars (checked 2026-12-08 from 2026 comparison guides, some written by HitPay; **confirm on each provider's own pricing page before choosing**):

| Provider | Singapore card | PayNow | Notes |
|---|---|---|---|
| Stripe | 3.4% + S$0.50 | 1.3% | +0.5% for foreign cards, +2% if currency is converted; S$15 per chargeback dispute. Strong developer tools. |
| HitPay | 2.8% + S$0.50 | 0.9% (min S$0.20) under S$100 | Foreign cards 3.65% + S$0.50, +2% for foreign currency. Next-day payout in SGD. |
| Airwallex | about 3.3% + S$0.50 | about 1.5% (one source) | Foreign cards about 3.6% + S$0.50. Rates vary between sources. |
| PayPal | 3.9% + S$0.50 | not offered | The most expensive for local buyers. |
| Manual PayNow (today) | — | S$0 | The owner checks each payment and issues the token by hand. |

**What it costs on our plans** (fee per sale):

| Plan | Price | Stripe card | Stripe PayNow | HitPay card | HitPay PayNow | PayPal card |
|---|---|---|---|---|---|---|
| 1 week | S$9.90 | S$0.84 | S$0.13 | S$0.78 | S$0.20 | S$0.89 |
| 1 month | S$19.90 | S$1.18 | S$0.26 | S$1.06 | S$0.20 | S$1.28 |
| 3 months | S$39.90 | S$1.86 | S$0.52 | S$1.62 | S$0.36 | S$2.06 |

What this means:
- **PayNow costs much less than cards** with every provider, so a checkout should offer PayNow first.
- **The fixed S$0.50 per card payment hurts the 1-week plan most**: about 8% of a S$9.90 sale on Stripe, against under 5% on the 3-month plan.
- **HitPay is cheapest for cards** (about S$0.06 to S$0.24 less per sale than Stripe) and for PayNow on the 3-month plan. **Stripe is cheapest for PayNow on the 1-week and 1-month plans**, because HitPay has a S$0.20 minimum.
- At 100 sales a month (mostly 1-month plans, half by PayNow), fees come to about S$72 a month on Stripe or S$63 on HitPay.

## Where to check usage
- **Email:** resend.com → Usage.
- **Requests:** Cloudflare dashboard → Workers & Pages → tp-trainer → Metrics.
- **Database:** Cloudflare dashboard → Storage & databases → D1 → tp-trainer → Metrics.
- **Automated checks:** GitHub → tp-simulator-app organisation → Settings → Billing.

## Sources
- [Cloudflare D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/)
- [Cloudflare D1 limits](https://developers.cloudflare.com/d1/platform/limits)
- [Cloudflare Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)
- [Resend account quotas and limits](https://resend.com/docs/knowledge-base/account-quotas-and-limits)
- [Resend pricing](https://resend.com/pricing)
- [Cloudflare .app domains](https://www.cloudflare.com/application-services/products/registrar/buy-app-domains)
- [GitHub plans](https://docs.github.com/en/get-started/learning-about-github/githubs-plans)
- Payment fees: [Stripe pricing (Singapore)](https://stripe.com/sg/pricing), [Stripe fees in Singapore (2026)](https://doany.ai/tools/stripe-fee-calculator/singapore), [Credit card merchant fees in Singapore (2026)](https://thekopinotes.com/articles/digital-banks/credit-card-merchant-fee-singapore/), [Best payment gateway in Singapore (2026), HitPay blog](https://hitpayapp.com/blog/payment-gateway-singapore), [10 best payment gateways Singapore (2026)](https://www.getonecart.com/list-of-payment-gateways-in-singapore/), [Payment gateways Singapore: fees and PayNow](https://singaporedigitalmarketing.sg/blog/payment-gateways-singapore/)
