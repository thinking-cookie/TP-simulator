// GET /api/plans → the plans and how to buy (shown on /start and in the game's lock screen).
import { json } from '../lib/util.js';
import { PLANS, HOW_TO_BUY, TRIAL_DRIVES } from '../lib/plans.js';

export const onRequestGet = () => json({ plans: PLANS, howToBuy: HOW_TO_BUY, trialDrives: TRIAL_DRIVES });
