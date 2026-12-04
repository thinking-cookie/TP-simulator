// The plans offered to learners. Shown on /start, in the game's lock screen and in /admin when issuing a token.
// Edit names, days and prices here. Prices are text only: payment is made to the owner directly.
export const PLANS = [
  { id: '7d',  name: '1 week',   days: 7,  price: 'S$X' },
  { id: '30d', name: '1 month',  days: 30, price: 'S$X' },
  { id: '90d', name: '3 months', days: 90, price: 'S$X' },
];

// How learners buy, shown with the plans.
export const HOW_TO_BUY = {
  text: 'Message us on TikTok with the plan you want. After payment you get a login link with your token.',
  url: 'https://www.tiktok.com/@thedesignessentials_',
};

export const TRIAL_DRIVES = 10;
export const MAX_DEVICES = 2;
