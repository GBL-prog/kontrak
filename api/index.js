// Keuangan Artha Suri Kost — versi Vercel. Satu function untuk halaman, login, dan data.
// Data disimpan di Upstash Redis (dipasang lewat menu Storage di Vercel). Tanpa library tambahan.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const VIEWS = path.join(__dirname, '..', 'views');
const COLLECTIONS = ['tx', 'rooms', 'months', 'settings'];
const SESSION_DAYS = 30, BACKUP_DAYS = 60;
const ADMIN = process.env.ADMIN_PASSWORD || '';
const VIEWER = process.env.VIEWER_PASSWORD || '';

// Nama variabel database bisa berbeda tergantung awalan yang dipilih di Vercel, jadi dicari dari akhirannya.
const envEnd = (...ends) => { for (const e of ends) for (const k of Object.keys(process.env)) if (k.endsWith(e) && process.env[k]) return process.env[k]; return '' };
const DB_URL = envEnd('KV_REST_API_URL', 'REDIS_REST_URL').replace(/\/+$/, '');
const DB_TOKEN = envEnd('KV_REST_API_TOKEN', 'REDIS_REST_TOKEN');

function setupError() {
  if (!DB_URL || !DB_TOKEN) return 'Database belum terhubung. Di Vercel buka Storage, hubungkan Upstash Redis ke project ini, lalu Redeploy.';
  if (ADMIN.length < 8) return 'ADMIN_PASSWORD belum diisi (minimal 8 karakter). Isi di Vercel: Settings > Environment Variables, lalu Redeploy.';
  if (VIEWER && VIEWER === ADMIN) return 'VIEWER_PASSWORD harus beda dengan ADMIN_PASSWORD.';
  return '';
}

// ---- database
async function redis(cmds, atomic) {
  const r = await fetch(DB_URL + (atomic ? '/multi-exec' : '/pipeline'), {
    method: 'POST', headers: { Authorization: 'Bearer ' + DB_TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds) });
  const j = await r.json().catch(() => null);
  if (!r.ok || !Array.isArray(j)) throw new Error('Database error ' + r.status + ' ' + (j && j.error || ''));
  return j.map(x => { if (x.error) throw new Error('Database: ' + x.error); return x.result });
}
const key = c => 'kost:' + c;
const toObj = a => { const o = {}; for (let i = 0; i < (a || []).length; i += 2) o[a[i]] = JSON.parse(a[i + 1]); return o };
async function readAll() {
  const r = await redis([['GET', key('rev')], ...COLLECTIONS.map(c => ['HGETALL', key(c)])], true);
  const out = { rev: +r[0] || 0 };
  COLLECTIONS.forEach((c, i) => { out[c] = toObj(r[i + 1]) });
  return out;
}
const strip = ({ rev, ...d }) => d;
const day = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10); // tanggal WIB
async function backup(name) { await redis([['SET', key('backup:' + name), JSON.stringify(strip(await readAll())), 'EX', BACKUP_DAYS * 86400]]) }
// Sebelum perubahan pertama tiap hari, kondisi data disalin dulu.
async function dailyBackup() { const [n] = await redis([['EXISTS', key('backup:' + day())]]); if (!n) await backup(day()) }
async function write(cmds) { const r = await redis([...cmds, ['INCR', key('rev')]], true); return r[r.length - 1] }

// ---- sesi & password
const sha = s => crypto.createHash('sha256').update(String(s)).digest();
const same = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));
let secretP;
function secret() { // kunci acak di database + password, jadi ganti password = semua orang login ulang
  secretP = secretP || redis([['SET', key('secret'), crypto.randomBytes(32).toString('hex'), 'NX'], ['GET', key('secret')]])
    .then(r => crypto.createHmac('sha256', r[1]).update(JSON.stringify([ADMIN, VIEWER])).digest());
  secretP.catch(() => { secretP = null });
  return secretP;
}
const sign = async v => crypto.createHmac('sha256', await secret()).update(v).digest('base64url');
async function makeToken(role) { const v = `${role}.${Date.now() + SESSION_DAYS * 864e5}`; return `${v}.${await sign(v)}` }
async function readRole(req) {
  const m = /(?:^|;\s*)sid=([^;]+)/.exec(req.headers.cookie || '');
  if (!m) return null;
  const [role, exp, sig] = m[1].split('.');
  if (!role || !exp || !sig) return null;
  if (!same(sig, await sign(`${role}.${exp}`))) return null;
  return +exp > Date.now() && ['admin', 'viewer'].includes(role) ? role : null;
}

// ---- util
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
const HEAD = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin', 'X-Robots-Tag': 'noindex' };
function send(res, code, body, headers = {}) {
  const obj = typeof body === 'object';
  res.writeHead(code, { ...HEAD, 'Content-Type': (obj ? 'application/json' : 'text/plain') + '; charset=utf-8', ...headers });
  res.end(obj ? JSON.stringify(body) : body);
}
function page(res, name) { res.writeHead(200, { ...HEAD, 'Content-Type': TYPES[path.extname(name)] }); res.end(fs.readFileSync(path.join(VIEWS, name))) }
const bad = m => Object.assign(new Error(m), { status: 400 });
async function readBody(req) {
  let b;
  try { b = req.body } catch { throw bad('Data tidak valid') } // Vercel sudah membaca body
  if (b === undefined) { const c = []; for await (const x of req) c.push(x); b = Buffer.concat(c) }
  if (typeof b === 'string' || Buffer.isBuffer(b)) { try { b = JSON.parse(b.toString() || '{}') } catch { throw bad('Data tidak valid') } }
  if (!isObj(b)) throw bad('Data tidak valid');
  return b;
}
const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
const ID = /^[A-Za-z0-9_-]{1,64}$/;

module.exports = async (req, res) => {
  try {
    const p = new URL(req.url, 'http://x').pathname, M = req.method;
    const err = setupError();
    if (err) return send(res, 503, p.startsWith('/api/') ? { error: err } : err);

    if (p === '/login' && M === 'GET') return page(res, 'login.html');
    if (p === '/api/login' && M === 'POST') {
      const ip = String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || '-').split(',')[0].trim(), k = key('fail:' + ip);
      const [n] = await redis([['GET', k]]);
      if (+n >= 10) return send(res, 429, { error: 'Terlalu banyak percobaan. Coba lagi 15 menit lagi.' });
      const pw = String((await readBody(req)).password || '');
      const role = same(pw, ADMIN) ? 'admin' : VIEWER && same(pw, VIEWER) ? 'viewer' : null;
      if (!role) { await redis([['SET', k, 0, 'EX', 900, 'NX'], ['INCR', k]], true); return send(res, 401, { error: 'Password salah.' }) }
      const https = req.headers['x-forwarded-proto'] === 'https' || process.env.VERCEL;
      return send(res, 200, { role }, { 'Set-Cookie': `sid=${await makeToken(role)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${https ? '; Secure' : ''}` });
    }
    if (p === '/api/logout' && M === 'POST') return send(res, 200, { ok: true }, { 'Set-Cookie': 'sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0' });

    // ---- semua di bawah ini perlu login
    const role = await readRole(req);
    if (!role) return p.startsWith('/api/') ? send(res, 401, { error: 'Belum login' }) : send(res, 302, '', { Location: '/login' });
    if (M === 'GET') {
      if (p === '/' || p === '/index.html') return page(res, 'index.html');
      if (p === '/report.js') return page(res, 'report.js');
      if (p === '/api/me') return send(res, 200, { role });
      if (p === '/api/all') return send(res, 200, await readAll());
      if (p === '/api/rev') return send(res, 200, { rev: +(await redis([['GET', key('rev')]]))[0] || 0 });
    }

    // ---- khusus admin
    const doc = /^\/api\/doc\/([a-z]+)\/([A-Za-z0-9_-]{1,64})$/.exec(p), bk = /^\/api\/backup(?:\/([0-9a-z-]{10,24}))?$/.exec(p);
    if (!doc && !bk && p !== '/api/import') return send(res, 404, 'Not found');
    if (role !== 'admin') return send(res, 403, { error: 'Akun ini hanya bisa melihat.' });
    if (bk && M === 'GET') { // unduh data sekarang, atau backup otomatis tanggal tertentu
      const data = bk[1] ? (await redis([['GET', key('backup:' + bk[1])]]))[0] : JSON.stringify(strip(await readAll()));
      if (!data) return send(res, 404, 'Tidak ada backup untuk tanggal itu.');
      return send(res, 200, data, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': `attachment; filename="backup-artha-suri-kost-${bk[1] || day()}.json"` });
    }
    if (req.headers['x-requested-with'] !== 'kost') return send(res, 403, { error: 'Ditolak' });
    if (p === '/api/import' && M === 'POST') { // ganti SEMUA data dengan isi file
      const d = await readBody(req);
      for (const c of COLLECTIONS) if (!isObj(d[c]) || !Object.entries(d[c]).every(([id, v]) => ID.test(id) && isObj(v))) throw bad('File ini bukan data Artha Suri Kost.');
      if (!Object.keys(d.tx).length) throw bad('File ini tidak berisi transaksi.');
      await backup('sebelum-unggah');
      const cmds = [];
      for (const c of COLLECTIONS) { cmds.push(['DEL', key(c)]); const e = Object.entries(d[c]); if (e.length) cmds.push(['HSET', key(c), ...e.flatMap(([id, v]) => [id, JSON.stringify(v)])]) }
      return send(res, 200, { ok: true, rev: await write(cmds), tx: Object.keys(d.tx).length });
    }
    if (doc && (M === 'PUT' || M === 'DELETE')) {
      const [, c, id] = doc;
      if (!COLLECTIONS.includes(c)) return send(res, 400, { error: 'Koleksi tidak dikenal' });
      const cmd = M === 'DELETE' ? ['HDEL', key(c), id] : ['HSET', key(c), id, JSON.stringify(await readBody(req))];
      await dailyBackup();
      return send(res, 200, { ok: true, rev: await write([cmd]) });
    }
    return send(res, 404, 'Not found');
  } catch (e) {
    if (e.status) return send(res, e.status, { error: e.message });
    console.error(e); send(res, 500, { error: 'Terjadi kesalahan di server' });
  }
};
