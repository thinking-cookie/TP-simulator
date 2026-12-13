// GET /api/plans → the plans and how to buy (shown on /start and in the game's lock screen; /admin issues from them).
// SHOW_PLANS = "0" (wrangler.toml) hides the plan list and prices from learners; the plans are still returned for /admin.
// PAYMENTS = "1" (feature 004): learners buy online (buy: true), so plans and prices always show;
// testPayments says the payment company is in test mode (no real money).
import { json } from '../lib/util.js';
import { PLANS, HOW_TO_BUY, HOW_TO_BUY_NO_PRICES, TRIAL_DRIVES } from '../lib/plans.js';
import { provider, paymentsOn } from '../lib/pay/index.js';

export const onRequestGet = ({ env }) => {
  const buy = paymentsOn(env);
  const showPlans = buy || env.SHOW_PLANS !== '0';
  let testPayments = false;
  if (buy) { try { testPayments = provider(env).isTest(env); } catch (e) { testPayments = false; } }
  return json({ plans: PLANS, showPlans, buy, testPayments, howToBuy: showPlans ? HOW_TO_BUY : HOW_TO_BUY_NO_PRICES, trialDrives: TRIAL_DRIVES });
};
