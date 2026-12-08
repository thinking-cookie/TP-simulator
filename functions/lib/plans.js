// The plans offered to learners. Shown on /start, in the game's lock screen and in /admin when issuing a token.
// Edit names, days and prices here. Prices are text only: payment is made to the owner directly.
// badge and note are optional: a short label and a line under the name (e.g. the weekly price and saving).
// Weekly price = price / (days / 7); saving is against buying 1 week at a time.
export const PLANS = [
  { id: '7d',  name: '1 week',   days: 7,  price: 'S$9.90' },
  { id: '30d', name: '1 month',  days: 30, price: 'S$19.90', badge: 'Most popular', note: 'S$4.64 a week · save 53%' },
  { id: '90d', name: '3 months', days: 90, price: 'S$39.90', badge: 'Best value',   note: 'S$3.10 a week · save 69%' },
];

// How learners buy, shown with the plans.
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
export const TESTER_DEVICES = 5;   // feature 002: tester tokens
export const devicesFor = (kind) => kind === 'tester' ? TESTER_DEVICES : MAX_DEVICES;
