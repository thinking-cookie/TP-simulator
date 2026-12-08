# Spec: Subscription access with expiring tokens

- **ID:** 001-subscription-access-token
- **Status:** Clarified
- **Created:** 2026-12-03

## Problem
The trainer is free and open to anyone at the GitHub Pages link, and its code is public. There is no way to charge for it. The owner wants to sell time-limited access: new visitors sign up with their email for a free taste, then pay for a plan, play until it expires, and buy again to continue.

## Who it is for
- **New visitors** (often from TikTok) who want to try the trainer before paying.
- **Paying learners** preparing for their TP test, who buy a plan for the weeks before their test and play on a phone and/or computer.
- **The owner**, who takes payment directly, issues a token for the plan bought, and needs access to stop by itself at expiry.

## User stories
- As a new visitor, I want to sign up with my email and get 10 free drives, so that I understand what the trainer offers before I pay.
- As a trial user, I want to carry on my free drives on another device or after clearing my browser by confirming my email again.
- As a trial user who has used up the 10 drives, I want a clear prompt explaining how to buy a subscription, so that I know how to keep practising.
- As a learner who has paid, I want to receive a login link and token, enter the token once on a sign-in page, and play.
- As a learner, I want to stay signed in on my phone and my laptop while my plan is valid, without retyping the token each visit.
- As a learner, I want to see when my access ends, so that I can renew before my test if needed.
- As a learner whose plan has expired, I want to be told clearly that it expired and how to renew.
- As the owner, I want to issue a token for a chosen plan length, have it stop working at expiry, and be able to revoke it or free up its devices.

## Acceptance criteria
**Free trial (email sign-up)**
- [x] AC1: Given a first-time visitor, when they open the site, then they see a page offering "Try 10 free drives" with an email box, and an "I have a token" option. The game does not start until one of these is completed.
- [x] AC1a: Given a visitor who enters their email, when they submit it, then the page asks for a 6-digit code, and they receive an email with that code and a backup confirmation link. Typing the code on the same page signs them in and opens the game, showing 10 free drives left. This works even when the email is read in a different app or device (e.g. the visitor came from TikTok's in-app browser).
- [x] AC1a2: Given the backup link, when it is opened, then it shows a "Continue to the game" button, and only pressing it signs that browser in. (Email security scanners that open links automatically do not use it up.)
- [x] AC1b: Given a code or link older than 30 minutes, already used, or entered wrongly 5 times, when it is used, then it is refused with a button to send a new one. The visitor can also resend the email or correct a mistyped address from the code screen.
- [x] AC2: Given a trial user, when they start a drive (starting the game, Restart, a checkpoint retry, or jumping to a course), then one free drive is used, and the number left is shown. Switching map or gearbox before the car has moved in the current run does not use a drive; switching after the car has moved counts as a new drive.
- [x] AC3: Given a trial user with 0 free drives left, when they try to start another drive, then the game is blocked and a purchase prompt explains the plans and how to buy, with a way to enter a token.
- [x] AC4: The free trial belongs to the email address. Given an email that has used its 10 drives, when the visitor confirms that email again (on another device, after clearing site data, in a private window, on another network, or days later), then they still have 0 drives left. Given an email with drives left, confirming it on another device carries on the same count.
- [x] AC4a: Variations of one address count as one email: upper/lower case, and for Gmail, dots and `+anything` (e.g. `a.b+1@gmail.com` = `ab@gmail.com`). Sign-ups from known throwaway email services are refused with a message to use a real email.
- [x] AC4b: Confirmation emails cannot be used to flood someone's inbox: a limited number of emails per address and per visitor per hour; past that, the page asks them to wait. Emails that would be wasted are not sent (added 2026-12-06, to make the email plan's daily limit last): a new code can be asked for once a minute, at most 3 emails per address a day, a misspelt popular provider (e.g. "gmial.com") gets a "Did you mean …?" first, and an address at a domain that doesn't exist is refused without an email.
- [x] AC4c: The sign-up page says in one or two lines what the email is used for (confirming the free trial and access messages) and links to a short privacy notice.

**Sign-in and access (paid)**
- [x] AC5: Given a valid, unexpired token, when it is entered on the sign-in page, then the game unlocks with no drive limit.
- [x] AC6: Given the login link the learner received, when they open it, then the sign-in page opens with the token already filled in.
- [x] AC7: Given a learner signed in on a device (trial or paid) whose access is still valid, when they return later, then the game opens without asking again.
- [x] AC8: Given an invalid or mistyped token, when it is entered, then the page says the token was not recognised and nothing unlocks.
- [x] AC9: Given a signed-in learner, when they look at the game, then they can see free drives left (trial) or the date their access ends (paid).

**Expiry and limits**
- [x] AC10: Given a token past its expiry date, when it is entered, or when a learner returns after expiry, then the game is locked and the page says access has expired, with how to renew.
- [x] AC11: Given a token already in use on 2 devices, when it is entered on a 3rd device, then it is refused with a message saying the device limit is reached and to contact the owner.
- [x] AC12: Given the owner revokes a token, when the learner next opens or plays the game, then access is locked as if expired.
- [x] AC13: Changing the device's clock does not extend access or the trial.
- [ ] AC14: Anyone with the link can open the site, sign up with an email and use their 10 free drives. After that, they cannot keep playing from the website without a valid token, and the game's code is not publicly available on GitHub to copy. (Known limits: someone who signs up again with a different real email gets another free trial; a trial user who saves a copy of the page with "Save page as" cannot be stopped.)

**Owner**
- [x] AC15: The owner can issue a token for a chosen plan length (e.g. 7, 30, 90 days) and get the login link to send, without editing the game. The plan's days count from when the token is issued, and the owner sees the expiry date when issuing.
- [x] AC16: The owner can revoke a token, reset its devices, and reset (give back 10 drives to) an email's free trial.

**Launch notice (released before the lock)**
- [x] AC19: Before the switch, players on the current free site see a dismissible notice: from <launch date> the trainer gives 10 free drives with an email sign-up, then needs a plan, plus the new address. The owner sets the date in one place. Dismissed once per device; it does not pause or block play.
- [ ] AC20: After the switch, the old address sends visitors to the new one.

**General**
- [x] AC17: The sign-up, "check your inbox", sign-in pages and purchase prompt work on an iPhone 13-sized screen with no horizontal scroll. The confirmation email reads well on a phone.
- [x] AC18: Test mode (`?test=1`) and the automated checks keep working, and test runs send no emails, use no trial drives and need no real token.

## Scope
**In:** launch notice on the current site, email sign-up with a 6-digit code (and backup link) for a free trial of 10 drives per email, purchase prompt, sign-in page with token, login link with token, staying signed in, expiry, device limit of 2 for tokens, revoke/reset, showing drives left or the expiry date, issuing tokens, privacy notice, moving to a host that enforces all of this.
**Out (not this feature):** in-game checkout or online payment (owner takes payment directly for now), automatic emailing of tokens, marketing or reminder emails, linking tokens to emails, user accounts with passwords, refunds.

## Rules and scoring
None. Driving rules and demerits are unchanged.

## Platforms and settings
Desktop and phone. Applies to the whole site, both maps (`circuit`, `cdc`) and all settings. Sign-up / sign-in replaces the existing first-visit name prompt. Must not clash with the controls tutorial and feedback popups, which pause the game.

## Open questions
None blocking. Plan names, lengths and prices are the owner's to set when issuing tokens. The owner needs a domain to send emails from (see plan).

## Clarifications
2026-12-03:
- **Lock level:** real lock now. The game is only sent to people allowed to play (trial or valid token), checked away from the player's browser. The site moves off plain GitHub Pages to a host that can do this (Cloudflare Pages suggested), and the code repository becomes private. The URL changes.
- **What is locked:** the whole game, after a free trial of **10 drives**. The trial is the hook to show learners what the trainer does.
- **What counts as a drive:** each new run from the start, each restart, each checkpoint retry.
- **Plans:** several plans of different lengths; each token carries its own length/expiry, set by the owner when issuing it.
- **Purchase:** manual for now. The learner pays the owner directly; the owner creates a token and sends the login link.
- **Devices:** one token works on up to 2 devices.
- **Trial protection: email sign-up only** (chosen over device fingerprinting). One free trial per confirmed email, no device fingerprint. Accepted: fewer visitors may try it because of the sign-up step; someone with a second real email gets a second trial; the owner needs a domain and an email-sending service, and must follow Singapore's PDPA for the stored emails.
2026-12-04 (plan review):
- **Confirming the email:** a 6-digit code typed on the same page, with the link as a backup behind a "Continue" button. Reason: TikTok's in-app browser and other devices don't share sign-in with the email app, and email scanners open links automatically.
- **Plan start:** a plan's days count from when the token is issued, not from first sign-in.
- **Map / gearbox switch:** free before the car has moved in the run; after that it counts as a drive (otherwise switching back and forth would give unlimited free runs).
- **Launch:** show a notice on the current free site for a week or two before switching (AC19).
- **Old test copies** (`test/`, `tracking-test/`) are no longer published on the site.

- **AC14:** the link is meant to be shared publicly. The lock is about continuing after the trial without paying, and about the code not being public.
- **Name prompt:** replaced by sign-up / sign-in. Paying learners are known by their token, which the owner can link to a name when issuing it.

## Notes for /plan
- The move affects the live URL, the TikTok/README links, PR previews, CI checks and the session tracker/feedback that use the player's name.
- "Free" vs paid wording in the README ("free, no install") must change.
