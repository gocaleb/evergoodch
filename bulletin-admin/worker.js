// 늘좋은교회 주보 관리자. 로그인, 함께 쓰는 저장 공간, 주보 만들기 화면을 맡습니다.
// 이 저장소는 공개이므로 비밀번호, 초대 주소, 실제 주보 내용은 여기에 적지 않습니다. 설명은 README.md
import { DurableObject } from 'cloudflare:workers';

const MAX_PEOPLE = 5, MAX_DOC = 400000, MAX_ROWS = 600, DAYS = 86400000, SESSION = 30 * DAYS, INVITE = 3 * DAYS, WINDOW = 15 * 60000, ROUNDS = 100000;
const COLS = { bulletins: /^\d{4}-\d\d-\d\d$/, events: /^e[a-z0-9]{4,30}$/, drafts: /^(bul|ev)-[123]$/ };
const enc = new TextEncoder();
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const sha = async (t) => hex(await crypto.subtle.digest('SHA-256', typeof t === 'string' ? enc.encode(t) : t));
const random = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
const cleanName = (n) => String(n ?? '').normalize('NFC').replace(/\s+/g, '').toLowerCase();
const okName = (n) => /^[가-힣a-z0-9]{2,20}$/.test(n);
const okPw = (p) => typeof p === 'string' && p.length >= 8 && p.length <= 200;
const stretch = async (pw, salt) => hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: ROUNDS }, await crypto.subtle.importKey('raw', enc.encode(pw.normalize('NFC')), 'PBKDF2', false, ['deriveBits']), 256));
const same = (a, b) => { let d = a.length ^ b.length; for (let i = 0; i < a.length && i < b.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return !d; };

export class Office extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS people(name TEXT PRIMARY KEY, owner INTEGER, salt TEXT, hash TEXT, invite TEXT, until INTEGER);
      CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, name TEXT, until INTEGER);
      CREATE TABLE IF NOT EXISTS fails(k TEXT PRIMARY KEY, n INTEGER, until INTEGER);
      CREATE TABLE IF NOT EXISTS docs(col TEXT, id TEXT, rev INTEGER, data TEXT, PRIMARY KEY(col, id));
      CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT);`);
  }
  row(q, ...a) { return this.sql.exec(q, ...a).toArray()[0]; }
  meta(k, v) { if (v === undefined) return this.row('SELECT v FROM meta WHERE k=?', k)?.v; this.sql.exec('INSERT OR REPLACE INTO meta VALUES(?,?)', k, String(v)); }
  // 틀린 비밀번호를 여러 번 넣으면 15분 동안 쉼. 확인하는 동안 먼저 세어 두어 한꺼번에 여러 번 시도할 수 없음
  blocked(keys) {
    const now = Date.now(); this.sql.exec('DELETE FROM fails WHERE until<?', now);
    if (keys.some(([k, max]) => (this.row('SELECT n FROM fails WHERE k=?', k)?.n || 0) >= max)) return true;
    for (const [k] of keys) this.sql.exec('INSERT INTO fails VALUES(?,1,?) ON CONFLICT(k) DO UPDATE SET n=n+1', k, now + WINDOW);
    return false;
  }
  async open(name) {
    const t = random(32), now = Date.now(); this.sql.exec('DELETE FROM sessions WHERE until<?', now);
    this.sql.exec('INSERT INTO sessions VALUES(?,?,?)', await sha(t), name, now + SESSION); return { token: t };
  }
  async login(name, pw, ip) {
    name = cleanName(name); const keys = [['ip:' + ip, 10], ['name:' + name, 20]];
    if (this.blocked(keys)) return { error: 'wait' };
    const p = okName(name) && this.row('SELECT * FROM people WHERE name=? AND hash IS NOT NULL', name), h = await stretch(okPw(pw) ? pw : '-', p?.salt || 'none');
    if (!p || !same(h, p.hash)) return { error: 'wrong' };
    if (this.row('SELECT hash FROM people WHERE name=?', name)?.hash !== p.hash) return { error: 'wrong' };
    for (const [k] of keys) this.sql.exec('DELETE FROM fails WHERE k=?', k);
    return this.open(name);
  }
  // 처음 설정 주소와 초대 주소. 한 번 쓰면 다시 쓸 수 없음
  async ticket(t) {
    const h = await sha(String(t || '')), now = Date.now();
    if (h === this.env.SETUP_HASH && now < this.env.SETUP_UNTIL && this.meta('setup') !== h) return { setup: h };
    const p = this.row('SELECT name FROM people WHERE invite=? AND until>?', h, now); return p ? { name: p.name, h } : null;
  }
  async peek(t, ip) { if (this.blocked([['peek:' + ip, 40]])) return { error: 'wait' }; const k = await this.ticket(t); return k ? { setup: !!k.setup, name: k.name || '' } : { error: 'link' }; }
  async claim(t, name, pw, seed) {
    if (!okPw(pw)) return { error: 'short' };
    if (!(await this.ticket(t))) return { error: 'link' };
    const salt = random(16), hash = await stretch(pw, salt), k = await this.ticket(t); if (!k) return { error: 'link' };
    name = k.setup ? cleanName(name) : k.name; if (!okName(name)) return { error: 'name' };
    if (k.setup) {
      this.meta('setup', k.setup); this.sql.exec('DELETE FROM people WHERE owner=1'); this.sql.exec('DELETE FROM people WHERE name=?', name); this.sql.exec('DELETE FROM sessions');
      this.sql.exec('INSERT INTO people VALUES(?,1,?,?,NULL,NULL)', name, salt, hash);
      if (!this.meta('seeded')) { this.meta('seeded', 1); for (const [col, o] of Object.entries(seed || {})) for (const [id, data] of Object.entries(o)) if (COLS[col]?.test(id)) this.put(col, id, 0, JSON.stringify(data)); }
    } else {
      this.sql.exec('UPDATE people SET salt=?, hash=?, invite=NULL, until=NULL WHERE name=?', salt, hash, name); this.sql.exec('DELETE FROM sessions WHERE name=?', name);
    }
    return this.open(name);
  }
  async who(t) { if (!/^[0-9a-f]{64}$/.test(t || '')) return null; const h = await sha(t); return this.row('SELECT p.name, p.owner FROM sessions s JOIN people p ON p.name=s.name WHERE s.token=? AND s.until>?', h, Date.now()) || null; }
  async logout(t) { this.sql.exec('DELETE FROM sessions WHERE token=?', await sha(t || '')); }
  people() { return this.sql.exec('SELECT name, owner, hash IS NOT NULL AS ready, invite IS NOT NULL AND until>? AS invited FROM people ORDER BY owner DESC, name', Date.now()).toArray(); }
  // 새 담당자를 넣거나, 비밀번호를 잊은 담당자에게 새 주소를 만들어 줌
  async invite(name) {
    name = cleanName(name); if (!okName(name)) return { error: 'name' };
    const t = random(24), h = await sha(t), p = this.row('SELECT owner FROM people WHERE name=?', name); if (p?.owner) return { error: 'owner' };
    if (!p && this.row('SELECT COUNT(*) AS n FROM people').n >= MAX_PEOPLE) return { error: 'full' };
    this.sql.exec('INSERT INTO people VALUES(?,0,NULL,NULL,?,?) ON CONFLICT(name) DO UPDATE SET invite=excluded.invite, until=excluded.until', name, h, Date.now() + INVITE);
    return { token: t, name };
  }
  remove(name) { const p = this.row('SELECT owner FROM people WHERE name=?', name); if (!p || p.owner) return { error: 'owner' }; this.sql.exec('DELETE FROM people WHERE name=?', name); this.sql.exec('DELETE FROM sessions WHERE name=?', name); return {}; }
  // 다른 Cloudflare 계정으로 옮길 때 쓰는 전체 내용. 계정과 비밀번호는 들어가지 않음
  seed(v) { if (v !== undefined) this.meta('seed', JSON.stringify({ sample: v.sample, own: v.own || {} })); return JSON.parse(this.meta('seed') || 'null'); }
  backup() { const docs = {}; for (const c of Object.keys(COLS)) docs[c] = Object.fromEntries(this.list(c).map((x) => [x.id, JSON.parse(x.data)])); return docs; }
  restore(b) {
    let n = 0, left = 0; this.seed(b);
    for (const col of Object.keys(COLS)) for (const [id, data] of Object.entries(b.docs?.[col] || {})) if (COLS[col].test(id) && data && typeof data === 'object') { if (!this.row('SELECT 1 FROM docs WHERE col=? AND id=?', col, id) && this.put(col, id, 0, JSON.stringify(data)).rev) n++; else left++; }
    return { n, left };
  }
  list(col) { return this.sql.exec('SELECT id, rev, data FROM docs WHERE col=?', col).toArray(); }
  revs() { return this.sql.exec("SELECT col, id, rev FROM docs WHERE col<>'drafts'").toArray(); }
  // base는 고치기 시작할 때의 번호. 그 사이 다른 기기가 고쳤으면 덮지 않고 알려 줌. data가 없으면 지움
  put(col, id, base, data) {
    const now = this.row('SELECT rev, data FROM docs WHERE col=? AND id=?', col, id), rev = now?.rev || 0;
    if (rev !== base) return now && now.data === data || !now && data == null ? { rev } : { conflict: true, rev };
    if (data == null) { this.sql.exec('DELETE FROM docs WHERE col=? AND id=?', col, id); return { rev: 0 }; }
    if (!now && this.row('SELECT COUNT(*) AS n FROM docs WHERE col=?', col).n >= MAX_ROWS) return { error: 'full' };
    const next = 1 + Number(this.meta('seq') || 0); this.meta('seq', next);
    this.sql.exec('INSERT OR REPLACE INTO docs VALUES(?,?,?,?)', col, id, next, data); return { rev: next };
  }
}

const SAFE = { 'X-Robots-Tag': 'noindex, nofollow', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', 'Strict-Transport-Security': 'max-age=31536000', 'Cache-Control': 'no-store' };
const json = (b, s = 200, h = {}) => new Response(JSON.stringify(b), { status: s, headers: { ...SAFE, 'Content-Type': 'application/json; charset=utf-8', ...h } });
const go = (to) => new Response(null, { status: 302, headers: { ...SAFE, Location: to } });
const csp = (n) => `default-src 'none'; script-src 'nonce-${n}' https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/; style-src 'unsafe-inline' https://cdn.jsdelivr.net; font-src https://cdn.jsdelivr.net data:; img-src 'self' data: blob:; connect-src 'self' https://gocaleb.github.io; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`;
// 화면의 판. 열어 둔 예전 화면으로 올리지 않도록, 화면이 보낸 판(X-Jubo-Version)과 견줌
const version = (env) => (env.APP ? ['index.html', 'store.js', 'publish.js', 'pdf.js'].map((n) => env.APP.files[n].sha.slice(0, 8)).join('') : '');
const html = (body, n) => new Response(body, { headers: { ...SAFE, 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': csp(n) } });
const COOKIE = '__Host-jubo', cookie = (t, age) => ({ 'Set-Cookie': `${COOKIE}=${t}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${age}` });
const embed = (v) => JSON.stringify(v).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, (c) => (c === '\u2028' ? '\\u2028' : '\\u2029'));

// 화면 파일은 함께 올린 파일(ASSETS)에서 읽음. ASSETS 없이 올린 시험용은 공개 저장소의 정해진 커밋에서 한 번만 받아 확인한 뒤 KV에 둠
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', woff: 'font/woff' }, NAMES = ['store.js', 'publish.js', 'qrcode.js', 'pdf.js', 'fonts/regular.woff', 'fonts/semibold.woff', 'fonts/bold.woff', 'fonts/serif.woff'];
const file = async (env, name) => {
  if (env.ASSETS) { const r = await env.ASSETS.fetch('https://assets/admin/' + (name === 'index.html' ? 'page.txt' : name)); if (!r.ok) throw new Error('asset ' + r.status); return r.arrayBuffer(); }
  const f = env.APP.files[name], key = 'f:' + f.sha; let b = await env.KV.get(key, 'arrayBuffer'); if (b) return b;
  const r = await fetch(`https://raw.githubusercontent.com/gocaleb/evergoodch/${env.APP.commit}/${f.from}`); if (!r.ok) throw new Error('file ' + r.status);
  b = await r.arrayBuffer(); if ((await sha(b)) !== f.sha) throw new Error('hash ' + name); await env.KV.put(key, b); return b;
};

// 홈페이지. 공개 저장소의 SITE_REF(보통 main) 파일을 KV에 두고 보여 줌. 5분마다 바뀌었는지만 물어보므로 주보, 유튜브, 일정, 번역 자동화가 main에 올린 내용이 저절로 나옴
// GitHub에 연결되지 않으면 KV에 둔 것을 그대로 보여 줌. 아래에 적은 페이지와 폴더 말고는 열리지 않음
const PAGE_NAMES = ['about', 'sermons', 'preview', 'news', 'gallery', 'welcome'], FRESH = 5 * 60000, checked = new Map();
const KINDS = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', json: 'application/json; charset=utf-8', ics: 'text/calendar; charset=utf-8', svg: 'image/svg+xml', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', pdf: 'application/pdf' };
const OPEN = { 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'SAMEORIGIN', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'Strict-Transport-Security': 'max-age=31536000' };
const latest = async (env, name, key, old) => {
  const path = name.split('/').map(encodeURIComponent).join('/'), from = [`https://raw.githubusercontent.com/gocaleb/evergoodch/${env.SITE_REF}/${path}`]; if (env.SITE_REF === 'main') from.push('https://gocaleb.github.io/evergoodch/' + path);
  for (const u of old ? from.slice(0, 1) : from) {
    try {
      const r = await fetch(u, { headers: old ? { 'If-None-Match': old.metadata.etag } : {}, signal: AbortSignal.timeout(old ? 2500 : 8000) });
      if (r.status === 304) { checked.set(key, Date.now()); return old; }
      if (r.status === 404) { checked.set(key, Date.now()); if (old) await env.KV.delete(key); return null; }
      if (!r.ok) throw new Error(u + ' ' + r.status);
      const value = await r.arrayBuffer(), etag = `"${(await sha(value)).slice(0, 32)}"`, metadata = { etag: r.headers.get('ETag') || etag, tag: etag };
      if (old?.metadata.tag !== etag) await env.KV.put(key, value, { metadata }).catch((e) => console.error(String(e)));
      checked.set(key, Date.now()); return { value, metadata };
    } catch (e) { console.error(String(e)); }
  }
  if (old) { checked.set(key, Date.now() - FRESH + 60000); return old; } // 1분 뒤에 다시 물어봄
  throw new Error('site ' + name);
};
// 홈페이지에 저장해 둔 저장소 파일. 5분이 지났으면 바뀌었는지 물어봄. 없으면 null
const stored = async (env, name) => {
  const key = `s:${env.SITE_REF}:${name}`; if (checked.size > 500) checked.clear();
  let f = await env.KV.getWithMetadata(key, { type: 'arrayBuffer', cacheTtl: 60 }); if (!f.value || !f.metadata) f = null;
  if (Date.now() - (checked.get(key) || 0) >= FRESH) return latest(env, name, key, f);
  return f || latest(env, name, key, null).catch(() => null);
};
// 주보 관리자에서 "홈페이지에 올리기"를 누른 내용. KV의 pub(주보 하나)와 pub:pdf:<날짜>에 두고, 저장소의 파일보다 새 것이면 이것을 먼저 보여 줌
// GitHub의 import-bulletin.yml이 같은 내용을 저장소에 옮기면(publishId가 같아지면) 다시 저장소 파일을 보여 줌. 그 뒤에 저장소에서 직접 고친 것이 가려지지 않게 하려는 것
const PUB = ['news', 'preview', 'events'].map((x) => `data/${x}.json`);
const live = async (env, name) => {
  const day = /^bulletins\/(\d{4}-\d\d-\d\d)\.pdf$/.exec(name);
  if (day) { const g = await env.KV.getWithMetadata('pub:pdf:' + day[1], { type: 'arrayBuffer', cacheTtl: 60 }); if (g.value && g.metadata) return { ...g, now: true }; }
  if (!PUB.includes(name)) return stored(env, name);
  const [f, pub] = await Promise.all([stored(env, name), env.KV.get('pub', { type: 'json', cacheTtl: 60 })]);
  if (!pub?.files?.[name] || f && (JSON.parse(new TextDecoder().decode(f.value)).publishId || 0) >= pub.id) return f;
  return { value: enc.encode(JSON.stringify(pub.files[name], null, 2) + '\n'), metadata: { tag: `"pub-${pub.id}"` } };
};
const site = async (req, env, url) => {
  const plain = (t, status) => new Response(`<!DOCTYPE html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>늘좋은교회</title><body style="font:20px/1.7 sans-serif;background:#faf8f4;color:#201e1b;text-align:center;padding:4rem 1rem;word-break:keep-all"><p>${t}</p><p><a style="color:#2c493e;font-weight:700" href="/">늘좋은교회 홈으로 가기</a></p>`, { status, headers: { ...OPEN, 'Content-Type': KINDS.html, 'Cache-Control': 'no-store' } });
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response(null, { status: 405, headers: { ...OPEN, Allow: 'GET, HEAD' } });
  let p; try { p = decodeURIComponent(url.pathname).slice(1).normalize('NFC'); } catch { return plain('없는 주소예요.', 404); }
  const page = p.replace(/\.html$/, ''), to = page === 'index' ? '/' : page !== p && PAGE_NAMES.includes(page) ? '/' + page : ''; if (to) return new Response(null, { status: 307, headers: { ...OPEN, Location: to + url.search } });
  const name = p === '' ? 'index.html' : PAGE_NAMES.includes(p) ? p + '.html' : p === 'favicon.svg' || /^(css|js|images|data|bulletins)\/[^\\?#%]+$/.test(p) && !p.split('/').some((x) => !x || x[0] === '.') ? p : '', kind = KINDS[name.split('.').pop()];
  if (!name || !kind) return plain('없는 주소예요.', 404);
  let f; try { f = await live(env, name); } catch (e) { console.error(String(e)); return plain('잠시 뒤에 다시 열어 주세요.', 503); }
  if (!f) return plain('없는 주소예요.', 404);
  const headers = { ...OPEN, 'Content-Type': kind, ETag: f.metadata.tag, 'Cache-Control': !f.now && /^(images|bulletins)\//.test(name) ? 'public, max-age=3600' : 'no-cache' };
  if ((req.headers.get('If-None-Match') || '').includes(f.metadata.tag)) return new Response(null, { status: 304, headers });
  return new Response(req.method === 'HEAD' ? null : f.value, { headers });
};

// 관리자 화면이 보낸 주보 내용을 홈페이지 파일 모양으로 만듦. 헌금 계좌와 지난 주보 목록은 받지 않고 지금 홈페이지의 것을 그대로 씀
const DAY = /^\d{4}-\d\d-\d\d$/, okDay = (d) => DAY.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;
const shift = (d, n) => new Date(Date.parse(d) + n * DAYS).toISOString().slice(0, 10), ko = (d) => { const [y, m, n] = d.split('-').map(Number); return `${y}년 ${m}월 ${n}일`; };
const word = (v, n = 200) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n), some = (a, n) => (Array.isArray(a) ? a : []).slice(0, n).filter((x) => x && typeof x === 'object');
const PARTS = [['sun-1', '주일 1부 예배', '주일 오전 09:00'], ['sun-2', '주일 2부 예배', '주일 오전 11:00'], ['sun-3', '주일 3부 예배', '주일 오후 02:00']];
export const calendarUrl = (e) => {
  const t = /(오전|오후)\s*(\d{1,2}):(\d\d)/.exec(e.timeLabel), day = (d) => d.replaceAll('-', ''), last = e.endDate || e.date; let dates = `${day(e.date)}/${day(shift(last, 1))}`;
  if (t) { const at = (min) => new Date(Date.parse(e.date) + min * 60000).toISOString().replace(/[-:]/g, '').slice(0, 15), from = ((t[2] % 12) + (t[1] === '오후' ? 12 : 0)) * 60 + Number(t[3]); dates = `${at(from)}/${at(from + 90)}`; }
  return 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: `[늘좋은교회] ${e.title}`, dates, ctz: 'Asia/Seoul', location: e.location, details: e.note });
};
export const compose = (base, b, id) => {
  const [news, preview, events] = PUB.map((n) => base[n]), today = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10), next = shift(b.date, 7), month = Number(next.slice(5, 7)) + '월', old = news.bulletin || {};
  const past = [...(old.date && old.pdfUrl ? [{ date: old.date, label: ko(old.date) + ' 주보', pdfUrl: old.pdfUrl }] : []), ...(news.pastBulletins || [])].filter((x, i, a) => x.date < b.date && a.findIndex((y) => y.date === x.date) === i).sort((x, y) => (x.date < y.date ? 1 : -1)).slice(0, 12);
  const said = some(b.announcements, 40).map((x) => ({ category: word(x.category, 20) || '안내', title: word(x.title), summary: word(x.summary, 2000), detail: word(x.detail, 4000) })).filter((x) => x.title).map((x, i) => ({ id: `news-${i + 1}`, category: x.category, date: b.date, title: x.title, summary: x.summary, detail: x.detail }));
  const roles = some(b.roles, 10).map((x) => ({ role: word(x.role, 40), people: word(x.people, 400) })).filter((x) => x.role && x.people);
  const services = PARTS.map(([sid, part, time], i) => { const x = some(b.services, 3)[i] || {}, now = { id: sid, part, time, title: word(x.title), scripture: word(x.scripture), preacher: word(x.preacher, 60) || '김완식 담임목사', previewVerses: (Array.isArray(x.verses) ? x.verses : []).slice(0, 200).map((v) => word(v, 2000)).filter(Boolean) }, was = preview.date === b.date && (preview.services || []).find((s) => s.id === sid && s.scripture === now.scripture); return { ...was, ...now }; });
  const names = new Map(), list = some(b.events, 40).filter((e) => okDay(e.date) && word(e.title)).map((e) => { const end = okDay(e.endDate) && e.endDate > e.date ? e.endDate : '', day = 'evt-' + e.date.replaceAll('-', ''), n = (names.get(day) || 0) + 1; names.set(day, n); return { id: day + (n > 1 ? '-' + n : ''), date: e.date, ...(end && { endDate: end }), dateLabel: word(e.dateLabel, 60), timeLabel: word(e.timeLabel, 40) || '시간 추후 안내', category: word(e.category, 40) || '교회 일정', title: word(e.title), location: word(e.location), note: word(e.note, 400) }; });
  // 구글 캘린더에서 온 일정과, 주보 날짜 전이지만 아직 끝나지 않은 일정은 남김
  const stay = (events.pastoralSchedule || []).filter((e) => { const end = e.endDate || e.date; return String(e.id).startsWith('gcal-') ? end >= today : end >= today && end < b.date; }).filter((e) => !list.some((x) => x.date === e.date && x.title === e.title));
  return {
    'data/news.json': { ...news, publishId: id, updatedAt: today, weekLabel: word(b.weekLabel, 60) || ko(b.date) + ' 주보', bulletin: { date: b.date, pdfUrl: `bulletins/${b.date}.pdf` }, announcements: said, nextWeekVolunteers: { serviceDate: `다음 주 (${ko(next)}) 및 ${month} 봉사자`, roles: roles.length ? roles : [{ role: '안내', people: '주보에서 확인해 주세요.' }] }, pastBulletins: past },
    'data/preview.json': { publishId: id, date: b.date, services },
    'data/events.json': { ...events, publishId: id, updatedAt: today, pastoralSchedule: [...stay, ...list].map((e) => ({ ...e, googleCalendarUrl: calendarUrl(e) })).sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0)) },
  };
};
const publish = async (req, env, by, get) => {
  if (!env.KV || !env.SITE_REF) return json({ error: 'nosite' }, 404);
  const base = {}; for (const n of PUB) { const f = await live(env, n); if (!f) return json({ error: 'site' }, 503); base[n] = JSON.parse(new TextDecoder().decode(f.value)); }
  if (get) return json(base);
  if (Number(req.headers.get('Content-Length') || 0) > 9e6) return json({ error: 'long' }, 413);
  let b, pdf; try { const f = await req.formData(); b = JSON.parse(f.get('data')); pdf = await f.get('pdf').arrayBuffer(); } catch { return json({ error: 'json' }, 400); }
  if (!b || !okDay(b.date) || !some(b.services, 3).some((x) => word(x.title))) return json({ error: 'json' }, 400);
  if (pdf.byteLength > 8e6 || new TextDecoder().decode(pdf.slice(0, 5)) !== '%PDF-') return json({ error: 'pdf' }, 400);
  if (b.date < (base[PUB[0]].bulletin?.date || '') && !b.older) return json({ error: 'older' }, 409);
  const id = Math.max(Date.now(), 1 + Math.max(...PUB.map((n) => base[n].publishId || 0)));
  await env.KV.put('pub:pdf:' + b.date, pdf, { metadata: { tag: `"${(await sha(pdf)).slice(0, 32)}"` } });
  await env.KV.put('pub', JSON.stringify({ id, by, files: compose(base, b, id) }));
  return json({ ok: 1, id });
};

export default {
  async fetch(req, env) {
    const url = new URL(req.url), p = url.pathname, first = async () => (await office.seed()) || (env.KV && (await env.KV.get('seed', 'json'))) || null, office = env.OFFICE.get(env.OFFICE.idFromName('main'), { locationHint: 'apac' });
    if (p === '/admin' || p === '/' && !env.SITE && !env.SITE_REF) return go('/admin/');
    if (!p.startsWith('/admin/')) return env.SITE_REF && env.KV ? site(req, env, url) : env.SITE && env.ASSETS ? env.ASSETS.fetch(req) : new Response('Not found', { status: 404, headers: SAFE });
    const token = (req.headers.get('Cookie') || '').match(/(?:^|;\s*)__Host-jubo=([0-9a-f]{64})/)?.[1], ip = req.headers.get('CF-Connecting-IP') || 'x', path = p.slice(7);
    const get = req.method === 'GET' || req.method === 'HEAD';
    if (!get && req.headers.get('Origin') !== url.origin) return json({ error: 'origin' }, 403);
    const read = async (max = MAX_DOC) => { const t = await req.text(); if (t.length > max) throw json({ error: 'long' }, 413); try { return JSON.parse(t) || {}; } catch { throw json({ error: 'json' }, 400); } };
    try {
      if (get && path === 'start') { const n = random(16); return html(page(path, n), n); }
      if (path === 'api/login' && !get) { const b = await read(), r = await office.login(b.name, b.pw, ip); return r.token ? json({ ok: 1 }, 200, cookie(r.token, SESSION / 1000)) : json(r, r.error === 'wait' ? 429 : 401); }
      if (path === 'api/peek' && !get) { const r = await office.peek((await read()).token, ip); return json(r, r.error ? 400 : 200); }
      if (path === 'api/claim' && !get) { const b = await read(), r = await office.claim(b.token, b.name, b.pw, (await first())?.docs); return r.token ? json({ ok: 1 }, 200, cookie(r.token, SESSION / 1000)) : json(r, 400); }
      const me = token ? await office.who(token) : null;
      if (get && path === 'login') { if (me) return go('/admin/'); const n = random(16); return html(page(path, n), n); }
      if (path === 'api/logout' && !get) { if (token) await office.logout(token); return json({ ok: 1 }, 200, cookie('', 0)); }
      if (!me) return path.startsWith('api/') || !get ? json({ error: 'login' }, 401) : go('/admin/login');

      if (get && path === '') {
        const seed = await first(); if (!seed?.sample) return me.owner ? go('/admin/people#first') : new Response('관리자가 아직 주보 내용을 넣지 않았어요. 잠시 뒤에 다시 열어 주세요.', { headers: { ...SAFE, 'Content-Type': 'text/plain; charset=utf-8' } });
        const n = random(16), t = new TextDecoder().decode(await file(env, 'index.html'));
        const put = { __NONCE__: n, '"__SAMPLE__"': embed(seed.sample), '"__OWN__"': embed(seed.own || {}), '"__ME__"': embed({ name: me.name, owner: !!me.owner, site: !!(env.KV && env.SITE_REF), v: version(env) }) };
        return html(t.replace(/__NONCE__|"__(?:SAMPLE|OWN|ME)__"/g, (k) => put[k]), n);
      }
      if (get && NAMES.includes(path)) return new Response(await file(env, path), { headers: { ...SAFE, 'Content-Type': TYPES[path.split('.').pop()], 'Cache-Control': path.startsWith('fonts/') ? 'private, max-age=604800' : 'no-store' } });
      if (get && path === 'people') { if (!me.owner) return go('/admin/'); const n = random(16); return html(page(path, n), n); }
      if (path === 'api/version' && get) return json({ v: version(env) });
      // 판을 보내지 않는 옛 화면(2027-01-02 이전)은 모르는 오류를 못 다루므로, '다시 로그인' 단추로 새 화면에 오게 함
      if (path === 'api/publish' && version(env) && req.headers.get('X-Jubo-Version') !== version(env)) return json({ error: req.headers.has('X-Jubo-Version') ? 'old' : 'login' }, 409);
      if (path === 'api/publish' && (get || req.method === 'POST')) return publish(req, env, me.name, get);
      if (path === 'api/revs' && get) return json(await office.revs());
      if (path === 'api/people') {
        if (!me.owner) return json({ error: 'owner' }, 403); if (get) return json(await office.people());
        const b = await read(), r = req.method === 'DELETE' ? await office.remove(String(b.name)) : await office.invite(b.name); return json(r, r.error ? 400 : 200);
      }
      if (path === 'api/backup') {
        if (!me.owner) return json({ error: 'owner' }, 403);
        if (get) { const s = (await first()) || {}; return json({ kind: 'evergood-bulletin-backup', at: new Date().toISOString(), sample: s.sample || null, own: s.own || {}, docs: await office.backup() }); }
        const b = await read(2e7); if (b.kind !== 'evergood-bulletin-backup' || !Array.isArray(b.sample?.sermons)) return json({ error: 'backup' }, 400);
        return json(await office.restore(b));
      }
      if (path === 'api/translate' && req.method === 'POST') {
        const r = await env.ENGLISH.fetch('https://english/', { method: 'POST', headers: { Origin: 'https://gocaleb.github.io', 'Content-Type': 'application/json' }, body: JSON.stringify({ texts: (await read()).texts }) });
        return new Response(r.body, { status: r.status, headers: { ...SAFE, 'Content-Type': 'application/json; charset=utf-8' } });
      }
      const m = /^api\/docs\/([a-z]+)(?:\/([a-z0-9-]+))?$/.exec(path);
      if (m && Object.hasOwn(COLS, m[1])) {
        if (get && !m[2]) return new Response('[' + (await office.list(m[1])).map((x) => `{"id":${JSON.stringify(x.id)},"rev":${x.rev},"data":${x.data}}`).join(',') + ']', { headers: { ...SAFE, 'Content-Type': 'application/json; charset=utf-8' } });
        if (m[2] && COLS[m[1]].test(m[2]) && (req.method === 'PUT' || req.method === 'DELETE')) {
          const b = await read(), del = req.method === 'DELETE'; if (!Number.isInteger(b.base) || !del && (!b.data || typeof b.data !== 'object' || Array.isArray(b.data))) return json({ error: 'json' }, 400);
          const r = await office.put(m[1], m[2], b.base, del ? null : JSON.stringify(b.data)); return json(r, r.conflict ? 409 : r.error ? 507 : 200);
        }
      }
      return json({ error: 'path' }, 404);
    } catch (e) { if (e instanceof Response) return e; console.error(e.stack || String(e)); return path.startsWith('api/') ? json({ error: 'server' }, 500) : new Response('잠시 뒤에 다시 열어 주세요.', { status: 500, headers: { ...SAFE, 'Content-Type': 'text/plain; charset=utf-8' } }); }
  },
};

/* ---------- 로그인, 처음 설정, 담당자 관리 화면 ---------- */
const CSS = `*{box-sizing:border-box}html{font-size:18px}body{margin:0;background:#faf8f4;color:#201e1b;font-family:Pretendard,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;line-height:1.6;word-break:keep-all}
main{max-width:30rem;margin:0 auto;padding:2.5rem 1.2rem 4rem}h1{color:#2c493e;font-size:1.6rem;line-height:1.35;margin:0 0 .3rem}h2{font-size:1.15rem;margin:2.2rem 0 .4rem;color:#2c493e}p{margin:.3rem 0 1rem;color:#504a42}
label{display:block;font-weight:600;margin:1.1rem 0 .3rem}input{width:100%;min-height:52px;font:inherit;padding:.5rem .8rem;border:1.5px solid #8b8478;border-radius:8px;background:#fff;color:inherit}
.b{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:.5rem 1.1rem;font:inherit;font-weight:600;border:1.5px solid #2c493e;border-radius:8px;background:#fff;color:#2c493e;cursor:pointer;text-decoration:none}.b.m{background:#2c493e;color:#fff}form .b.m{width:100%;margin-top:1.4rem;min-height:54px}.b:disabled{opacity:.6}
:focus-visible{outline:3px solid #c98f1b;outline-offset:2px}.e{color:#a12a1f;font-weight:600;margin:1rem 0 0}.e:empty{display:none}ul{list-style:none;padding:0;margin:.6rem 0}li{border-top:1px solid #ddd5c7;padding:.9rem 0}li b{font-size:1.1rem}li span{color:#504a42;margin-left:.5rem}.o{display:flex;flex-wrap:wrap;gap:.5rem;margin-top:.5rem}
.box{border:2px solid #2c493e;border-radius:10px;background:#fff;padding:1rem;margin:1rem 0}.box input{font-size:.95rem}`;
const BASE = `const $=s=>document.querySelector(s),WHY={wrong:'이름이나 비밀번호가 맞지 않아요.',wait:'여러 번 틀려서 잠시 멈췄어요. 15분 뒤에 다시 해 주세요.',link:'이미 썼거나 기간이 지난 주소예요. 관리자에게 새 주소를 받아 주세요.',short:'비밀번호는 8자 이상으로 정해 주세요.',name:'이름은 띄어쓰기 없이 한글, 영어, 숫자로 2~20자까지 쓸 수 있어요.',full:'담당자는 관리자까지 5명까지만 넣을 수 있어요.',owner:'관리자 계정은 여기에서 바꿀 수 없어요.',login:'로그인이 풀렸어요. 다시 로그인해 주세요.',backup:'여기에서 받은 전체 내용 파일이 아니에요.'};
const call=async(p,b,m='POST')=>{let r;try{r=await fetch('/admin/api/'+p,m=='GET'?{}:{method:m,headers:{'Content-Type':'application/json'},body:JSON.stringify(b)})}catch(e){throw Error('인터넷 연결을 확인하고 다시 눌러 주세요.')}const j=await r.json().catch(()=>({}));if(!r.ok)throw Error(WHY[j.error]||'잠시 뒤에 다시 해 주세요.');return j};
const act=async(b,f)=>{b.disabled=true;$('.e').textContent='';try{await f()}catch(e){$('.e').textContent=e.message}b.disabled=false};
`;
const PAGES = {
  login: ['주보 관리자 로그인', `<h1>늘좋은교회 주보 관리자</h1><p>초대받은 담당자만 들어갈 수 있어요.</p><form><label for="n">이름</label><input id="n" name="username" autocomplete="username" autocapitalize="none" required><label for="p">비밀번호</label><input id="p" type="password" name="password" autocomplete="current-password" required><p class="e" role="alert"></p><button class="b m">로그인</button></form><p style="margin-top:1.5rem">비밀번호를 잊으셨으면 관리자에게 새 주소를 받아 주세요.</p>`,
    `$('form').addEventListener('submit',e=>{e.preventDefault();act($('.m'),async()=>{await call('login',{name:$('#n').value,pw:$('#p').value});location.replace('/admin/')})})`],
  start: ['비밀번호 정하기', `<h1 id="h">비밀번호 정하기</h1><p id="d" role="status">주소를 확인하고 있어요.</p><form hidden><label for="n">로그인할 이름</label><input id="n" name="username" autocomplete="username" autocapitalize="none" required><label for="p">새 비밀번호 (8자 이상)</label><input id="p" type="password" name="password" autocomplete="new-password" minlength="8" required><label for="q">비밀번호 한 번 더</label><input id="q" type="password" autocomplete="new-password" required><button class="b m">정하고 들어가기</button></form><p class="e" role="alert"></p>`,
    `const t=location.hash.slice(1);call('peek',{token:t}).then(k=>{$('form').hidden=false;$('#n').value=k.name;$('#n').readOnly=!k.setup;$('#d').textContent=k.setup?'관리자 계정을 만들어요. 이름과 비밀번호를 직접 정해 주세요.':k.name+'님, 앞으로 쓸 비밀번호를 정해 주세요.'}).catch(e=>{$('#d').textContent='';$('.e').textContent=e.message});
$('form').addEventListener('submit',e=>{e.preventDefault();act($('.m'),async()=>{if($('#p').value!==$('#q').value)throw Error('두 비밀번호가 서로 달라요.');await call('claim',{token:t,name:$('#n').value,pw:$('#p').value});location.replace('/admin/')})})`],
  people: ['담당자 관리', `<a class="b" href="/admin/">주보 만들기로 돌아가기</a><h1 style="margin-top:1.5rem">담당자 관리</h1><p>여기에 있는 분만 로그인할 수 있어요.</p><div id="out" role="status"></div><p class="e" role="alert"></p><ul></ul><h2>담당자 추가</h2><p>이름을 넣으면 초대 주소가 나와요. 그 주소를 받은 분이 비밀번호를 직접 정해요.</p><form><label for="n">이름</label><input id="n" autocomplete="off" required><button class="b m">초대 주소 만들기</button></form><h2>전체 내용 보관과 옮기기</h2><p>주보, 순서지, 임시 저장을 파일 하나로 받아요. 다른 곳에 새로 만든 관리자 페이지에 그 파일을 넣으면 그대로 이어서 쓸 수 있어요. 이미 있는 주보는 덮지 않아요.</p><div class="o"><button type="button" class="b" id="bk">전체 내용 받기</button><label class="b" style="margin:0" for="rs">파일 넣기</label><input type="file" id="rs" accept=".json,application/json" style="position:absolute;opacity:0;width:1px;height:1px;min-height:0;padding:0"></div><p id="bs" role="status"></p>`,
    `const el=(t,x,c)=>{const e=document.createElement(t);if(x)e.textContent=x;if(c)e.className=c;return e};
const draw=async()=>{const u=$('ul'),a=await call('people',0,'GET');u.replaceChildren(...a.map(p=>{const l=el('li'),o=el('div','','o');l.append(el('b',p.name),el('span',p.owner?'관리자':p.ready?'사용 중':p.invited?'초대함, 아직 안 들어옴':'초대 기간 지남'));if(!p.owner){const n=el('button','새 비밀번호 주소','b'),d=el('button','삭제','b');n.onclick=()=>act(n,()=>make(p.name));d.onclick=()=>{if(!d.dataset.s){d.dataset.s=1;d.textContent='정말 삭제할까요? 한 번 더 누르세요';return}act(d,async()=>{await call('people',{name:p.name},'DELETE');$('#out').replaceChildren();await draw()})};o.append(n,d);l.append(o)}return l}))};
const make=async name=>{const r=await call('people',{name}),u=location.origin+'/admin/start#'+r.token,b=el('div','','box'),i=el('input'),c=el('button','주소 복사','b m'),o=el('div','','o');i.readOnly=true;i.value=u;i.setAttribute('aria-label','초대 주소');c.onclick=async()=>{try{await navigator.clipboard.writeText(u);c.textContent='복사했어요'}catch(e){i.select();c.textContent='주소를 길게 눌러 복사해 주세요'}};o.append(c);if(navigator.share){const s=el('button','보내기','b');s.onclick=()=>navigator.share({text:'늘좋은교회 주보 관리자 초대 주소예요. 열어서 비밀번호를 정해 주세요.\\n'+u}).catch(()=>{});o.append(s)}b.append(el('b',r.name+'님에게 이 주소를 보내 주세요'),el('p','3일 안에 한 번만 쓸 수 있어요. 다른 분에게는 보내지 마세요.'),i,o);$('#out').replaceChildren(b);b.scrollIntoView({block:'nearest'});await draw()};
$('form').addEventListener('submit',e=>{e.preventDefault();act($('.m'),async()=>{await make($('#n').value);$('#n').value=''})});draw().catch(e=>$('.e').textContent=e.message);
if(location.hash=='#first'){$('#bs').innerHTML='<b>아직 주보 내용이 없어요. 전에 쓰던 관리자 페이지의 담당자 관리에서 "전체 내용 받기"로 받은 파일을 "파일 넣기"로 넣어 주세요.</b>';$('#bs').scrollIntoView({block:'center'})}
$('#bk').onclick=()=>act($('#bk'),async()=>{const b=await call('backup',0,'GET'),a=el('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(b)],{type:'application/json'}));a.download='주보관리자-전체내용-'+new Date(Date.now()+324e5).toISOString().slice(0,10)+'.json';a.click();$('#bs').textContent='받은 파일에는 성도님 성함이 들어 있으니 다른 분에게 보내지 마세요.'});
$('#rs').onchange=()=>{const f=$('#rs').files[0];if(f)act($('#bk'),async()=>{let b;try{b=JSON.parse(await f.text())}catch(e){throw Error(WHY.backup)}const r=await call('backup',b);$('#rs').value='';$('#bs').textContent=r.n+'개를 넣었어요.'+(r.left?' 이미 있던 '+r.left+'개는 그대로 두었어요.':'')})}`],
};
const page = (k, n) => `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${PAGES[k][0]}</title><link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/static/pretendard-dynamic-subset.css"><style>${CSS}</style></head><body><main>${PAGES[k][1]}</main><script nonce="${n}">${BASE}${PAGES[k][2]}</script></body></html>`;
