// POST /api/admin/logout
import { json, withCookies } from '../../lib/util.js';
import { clearCookie } from '../../lib/cookies.js';
import { ADMIN } from '../../lib/access.js';

export const onRequestPost = () => withCookies(json({ ok: true }), [clearCookie(ADMIN, 'Strict')]);
