// The plans offered to learners. Shown on /start, in the game's lock screen and in /admin when issuing a token.
// Edit names, days and prices here. amount (in cents) is what online payment charges (feature 004);
// the price text is made from it, so the shown and the charged price can't differ.
// badge and note are optional: a short label and a line under the name (e.g. the weekly price and saving).
// Weekly price = price / (days / 7); saving is against buying 1 week at a time.
export const CURRENCY = 'sgd';
export const money = (cents) => 'S$' + (cents / 100).toFixed(2);
export const PLANS = [
  { id: '7d',  name: '1 week',   days: 7,  amount: 990 },
  { id: '30d', name: '1 month',  days: 30, amount: 1990, badge: 'Most popular', note: 'S$4.64 a week · save 53%' },
  { id: '90d', name: '3 months', days: 90, amount: 3990, badge: 'Best value',   note: 'S$3.10 a week · save 69%' },
].map(p => ({ ...p, currency: CURRENCY, price: money(p.amount) }));
export const planById = (id) => PLANS.find(p => p.id === id) || null;

// How learners buy, shown with the plans when online payment is off (PAYMENTS = "0").
export const HOW_TO_BUY = {
  text: 'Message us on TikTok with the plan you want. After payment you get a login link with your token.',
  url: 'https://www.tiktok.com/@thedesignessentials_',
};
// Shown instead when the plan list is hidden (SHOW_PLANS = "0").
export const HOW_TO_BUY_NO_PRICES = {
  text: 'Message us on TikTok to keep practising. After payment you get a login link with your token.',
  url: HOW_TO_BUY.url,
};

export const TRIAL_DRIVES = 10;
export const MAX_DEVICES = 2;
