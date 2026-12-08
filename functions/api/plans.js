// GET /api/plans → the plans and how to buy (shown on /start and in the game's lock screen; /admin issues from them).
// SHOW_PLANS = "0" (wrangler.toml) hides the plan list and prices from learners; the plans are still returned for /admin.
import { json } from '../lib/util.js';
import { PLANS, HOW_TO_BUY, HOW_TO_BUY_NO_PRICES, TRIAL_DRIVES } from '../lib/plans.js';

export const onRequestGet = ({ env }) => {
  const showPlans = env.SHOW_PLANS !== '0';
  return json({ plans: PLANS, showPlans, howToBuy: showPlans ? HOW_TO_BUY : HOW_TO_BUY_NO_PRICES, trialDrives: TRIAL_DRIVES });
};
