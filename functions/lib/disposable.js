// Common throwaway email services. Sign-ups from these (and their subdomains) are refused.
// Not complete: add domains here when you see them in the trials list.
export const DISPOSABLE = new Set(`
10minutemail.com 10minutemail.net 20minutemail.com 33mail.com anonbox.net anonymbox.com burnermail.io
discard.email discardmail.com dispostable.com dropmail.me emailondeck.com emailfake.com emailnax.com
fakeinbox.com fakemail.net fakemailgenerator.com getairmail.com getnada.com guerrillamail.biz guerrillamail.com
guerrillamail.de guerrillamail.info guerrillamail.net guerrillamail.org guerrillamailblock.com grr.la sharklasers.com
spam4.me pokemail.net harakirimail.com inboxbear.com inboxkitten.com incognitomail.org jetable.org mail-temp.com
mail.tm mail7.io mailcatch.com maildrop.cc mailinator.com mailinator.net mailinator2.com mailnesia.com mailpoof.com
mailsac.com mailtemp.net mintemail.com moakt.com mohmal.com mytemp.email mytrashmail.com nada.email nwytg.net
one-time.email onetimeemail.net spambog.com spambox.us spamgourmet.com spamex.com tempail.com tempinbox.com
temp-mail.io temp-mail.org tempmail.com tempmail.dev tempmail.net tempmail.plus tempmailo.com tempr.email
tempmailaddress.com throwawaymail.com tmail.ws tmpmail.net tmpmail.org trashmail.com trashmail.de trashmail.io
trashmail.net yopmail.com yopmail.fr yopmail.net emltmp.com dropmail.me 1secmail.com 1secmail.net 1secmail.org
byom.de cuvox.de dayrep.com einrot.com fleckens.hu gustr.com jourrapide.com rhyta.com superrito.com teleworm.us
armyspy.com mailbox.in.ua linshiyouxiang.net minuteinbox.com luxusmail.org tempemail.co emailtemporanea.net
`.split(/\s+/).filter(Boolean));
