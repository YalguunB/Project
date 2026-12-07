/* backend/src/oauth.js — "Continue with Google" and "Continue with GitHub". Shared by the Express server and the Cloudflare Worker:
   only fetch and WebCrypto here, no Node or Cloudflare imports. Each caller passes
     dbx.all(sql, args) -> rows      dbx.batch([[sql, args], ...]) -> runs them all or none
     owns(id, key) -> bool           does this browser's secret own that anonymous traveler id (claims it if new)
     newSession(id, name) -> token   a fresh session for an account
   Every function returns { status, body }.

   The page sends people to the provider and back (no provider script runs on the page):
   - Google returns a signed ID token in the address fragment. We check its signature against Google's public keys, the audience
     (our client id), the issuer, the expiry and the nonce the page made before leaving.
   - GitHub returns a one-time code. We trade it for an access token with the client secret (never sent to the page) and read the user.
   An identity (provider + its user id) is linked to one MoodTrip account in the identities table:
   - known identity           -> sign in to that account
   - signed in, new identity  -> link it to the current account ("Connect Google" in the account menu)
   - otherwise                -> a new account, named after the provider profile, that takes over this browser's anonymous traveler
   Accounts made this way have no password (hash '!', which no PBKDF2 hex string equals). */
const NAME_RE = /^[a-z0-9_.-]{3,24}$/i, ID_RE = /^[0-9a-f]{32}$/, KEY_RE = /^[0-9a-f]{64}$/;
const ok = body => ({ status: 200, body }), bad = (error, status = 400) => ({ status, body: { error } });
const hexOf = bytes => [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
const b64url = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
const jsonOf = part => JSON.parse(new TextDecoder().decode(b64url(part)));

/* Google's signing keys change every few days: keep them for an hour */
let googleKeys = null, googleKeysAt = 0;
async function googleKey(kid, fetchFn) {
  if (!googleKeys || Date.now() - googleKeysAt > 3600e3 || !googleKeys.some(k => k.kid === kid)) {
    const r = await fetchFn('https://www.googleapis.com/oauth2/v3/certs');
    if (!r.ok) throw new Error('google_keys');
    googleKeys = (await r.json()).keys || []; googleKeysAt = Date.now();
  }
  return googleKeys.find(k => k.kid === kid) || null;
}
export async function verifyGoogle(token, clientId, nonce, fetchFn = fetch) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3 || token.length > 4096) return null;
  let head, claims; try { head = jsonOf(parts[0]); claims = jsonOf(parts[1]); } catch (e) { return null; }
  if (head.alg !== 'RS256' || !head.kid) return null;
  const jwk = await googleKey(head.kid, fetchFn); if (!jwk) return null;
  const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: 'RS256', ext: true }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const good = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64url(parts[2]), new TextEncoder().encode(parts[0] + '.' + parts[1]));
  const now = Date.now() / 1000;
  if (!good || !['accounts.google.com', 'https://accounts.google.com'].includes(claims.iss) || claims.aud !== clientId || !(claims.exp > now)
      || !(claims.iat < now + 300) || !nonce || claims.nonce !== nonce || !claims.sub) return null;
  return { sub: String(claims.sub), email: claims.email_verified ? String(claims.email || '') : '', name: String(claims.given_name || claims.name || '') };
}
async function githubUser(code, redirectUri, cfg, fetchFn = fetch) {
  const r = await fetchFn('https://github.com/login/oauth/access_token', { method: 'POST', headers: { accept: 'application/json', 'content-type': 'application/json' },
    body: JSON.stringify({ client_id: cfg.githubClientId, client_secret: cfg.githubClientSecret, code, redirect_uri: redirectUri }) });
  const t = r.ok ? await r.json() : null;
  if (!t || !t.access_token) return null;
  const u = await fetchFn('https://api.github.com/user', { headers: { authorization: `Bearer ${t.access_token}`, accept: 'application/vnd.github+json', 'user-agent': 'MoodTrip' } });
  const me = u.ok ? await u.json() : null;
  return me && me.id ? { sub: String(me.id), email: '', name: String(me.login || me.name || '') } : null;
}

const randHex = n => hexOf(crypto.getRandomValues(new Uint8Array(n)));
const baseName = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/@.*$/, '').replace(/[^A-Za-z0-9_.-]+/g, '').slice(0, 20);

export function oauthService({ dbx, cfg, owns, newSession, fetchFn = fetch }) {
  const providers = () => ok({ google: cfg.googleClientId || null, github: cfg.githubClientId || null });

  async function freeName(want) {
    let base = baseName(want); if (base.length < 3) base = (base + 'traveler').slice(0, 20);
    for (let i = 0; i < 12; i++) {
      const name = i ? `${base.slice(0, 20)}${Math.floor(Math.random() * (i < 4 ? 100 : 10000))}` : base;
      if (NAME_RE.test(name) && !(await dbx.all('SELECT 1 AS x FROM accounts WHERE name = ?', [name.toLowerCase()])).length) return name;
    }
    return 'traveler' + randHex(4);
  }

  /* POST /api/auth/oauth { provider, credential, nonce } (Google) or { provider, code, redirect_uri } (GitHub), plus { id, key } of this browser */
  async function enter(body, sess, origin) {
    if (!body || typeof body !== 'object') return bad('bad_json');
    let who = null;
    try {
      if (body.provider === 'google') {
        if (!cfg.googleClientId) return bad('provider_off', 404);
        who = await verifyGoogle(body.credential, cfg.googleClientId, typeof body.nonce === 'string' ? body.nonce : '', fetchFn);
      } else if (body.provider === 'github') {
        if (!cfg.githubClientId || !cfg.githubClientSecret) return bad('provider_off', 404);
        if (typeof body.code !== 'string' || !/^[\w-]{4,80}$/.test(body.code) || body.redirect_uri !== origin + '/') return bad('bad_request');
        who = await githubUser(body.code, body.redirect_uri, cfg, fetchFn);
      } else return bad('bad_request');
    } catch (e) { return bad('provider_error', 502); }
    if (!who) return bad('provider_denied', 401);
    const provider = body.provider;

    const linked = (await dbx.all('SELECT name FROM identities WHERE provider = ? AND sub = ?', [provider, who.sub]))[0];
    if (linked) {
      const acc = (await dbx.all('SELECT display, id FROM accounts WHERE name = ?', [linked.name]))[0];
      if (!acc) return bad('provider_denied', 401);
      if (sess && sess.id !== acc.id) return bad('identity_in_use', 409);
      return ok({ id: acc.id, name: acc.display, token: await newSession(acc.id, acc.display), provider });
    }
    const now = Date.now();
    if (sess) {                                           // signed in: connect this identity to the current account
      const acc = (await dbx.all('SELECT name, display FROM accounts WHERE id = ?', [sess.id]))[0];
      if (!acc) return bad('signed_out', 401);
      await dbx.batch([['INSERT OR IGNORE INTO identities (provider, sub, name, email, created) VALUES (?, ?, ?, ?, ?)', [provider, who.sub, acc.name, who.email, now]]]);
      return ok({ id: sess.id, name: acc.display, token: await newSession(sess.id, acc.display), provider, linked: true });
    }
    /* a new account. It takes this browser's anonymous traveler, unless that one already belongs to an account (then a fresh id) */
    let id = typeof body.id === 'string' ? body.id : '';
    const key = typeof body.key === 'string' ? body.key : '';
    if (!ID_RE.test(id) || !KEY_RE.test(key) || !(await owns(id, key))
        || (await dbx.all('SELECT 1 AS x FROM accounts WHERE id = ?', [id])).length) id = randHex(16);
    const display = await freeName(who.name || who.email);
    await dbx.batch([
      ['INSERT INTO accounts (name, display, id, salt, hash, created) VALUES (?, ?, ?, ?, ?, ?)', [display.toLowerCase(), display, id, '', '!', now]],
      ['INSERT INTO identities (provider, sub, name, email, created) VALUES (?, ?, ?, ?, ?)', [provider, who.sub, display.toLowerCase(), who.email, now]]
    ]);
    return ok({ id, name: display, token: await newSession(id, display), provider, created: true });
  }

  /* GET /api/auth/identities: which providers this account can sign in with */
  async function identities(sess) {
    if (!sess) return bad('signed_out', 401);
    const acc = (await dbx.all('SELECT name, hash FROM accounts WHERE id = ?', [sess.id]))[0];
    if (!acc) return bad('signed_out', 401);
    const rows = await dbx.all('SELECT provider FROM identities WHERE name = ?', [acc.name]);
    return ok({ providers: rows.map(r => r.provider), password: acc.hash !== '!' });
  }
  return { providers, enter, identities };
}
