// Вход в /admin: пароль + одноразовый код (TOTP), сессия в подписанной cookie.
// Секреты живут только в переменных окружения, в репозитории их нет.
const crypto = require("crypto");

const COOKIE = "qadam_admin", TTL = 12 * 3600;
const MAX_FAILS = 5, LOCK_MS = 15 * 60 * 1000;
const env = k => process.env[k] || "";
const ready = () => Boolean(env("ADMIN_PASSWORD_HASH") && env("ADMIN_TOTP_SECRET") && env("SESSION_SECRET"));

const scrypt = (password, salt) =>
  crypto.scryptSync(String(password).normalize("NFKC"), salt, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });

function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  return `${salt.toString("hex")}:${scrypt(password, salt).toString("hex")}`;
}
function checkPassword(password, stored) {
  const [salt, hash] = String(stored).split(":");
  if (!salt || !hash) return false;
  const want = Buffer.from(hash, "hex"), got = scrypt(password, Buffer.from(salt, "hex"));
  return want.length === got.length && crypto.timingSafeEqual(want, got);
}

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
function newTotpSecret() {
  return [...crypto.randomBytes(32)].map(b => B32[b & 31]).join("");
}
function fromBase32(s) {
  let bits = 0, value = 0; const out = [];
  for (const ch of s.toUpperCase().replace(/[^A-Z2-7]/g, "")) {
    value = (value << 5) | B32.indexOf(ch); bits += 5;
    if (bits >= 8) { bits -= 8; out.push((value >>> bits) & 255); value &= (1 << bits) - 1; }
  }
  return Buffer.from(out);
}
function totp(secret, step) {
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(step));
  const mac = crypto.createHmac("sha1", fromBase32(secret)).update(msg).digest();
  const at = mac[19] & 15;
  return String((mac.readUInt32BE(at) & 0x7fffffff) % 1e6).padStart(6, "0");
}
// Возвращает номер 30-секундного шага, к которому подошёл код, или 0. Допуск ±1 шаг на неточные часы.
function matchTotp(code, secret, now = Date.now()) {
  if (!/^\d{6}$/.test(code)) return 0;
  const step = Math.floor(now / 30000); let hit = 0;
  for (const s of [step - 1, step, step + 1])
    if (crypto.timingSafeEqual(Buffer.from(totp(secret, s)), Buffer.from(code))) hit = s;
  return hit;
}

// Подпись зависит и от хеша пароля: сменили пароль, и старые сессии перестали работать.
const sign = exp => crypto.createHmac("sha256", env("SESSION_SECRET")).update(`${exp}.${env("ADMIN_PASSWORD_HASH")}`).digest("base64url");
function isAuthed(req) {
  if (!ready()) return false;
  const raw = String(req.headers.cookie || "").split(/;\s*/).find(c => c.startsWith(COOKIE + "="));
  if (!raw) return false;
  const [exp, mac] = raw.slice(COOKIE.length + 1).split(".");
  if (!/^\d+$/.test(exp) || !mac || Number(exp) < Date.now() / 1000) return false;
  const want = Buffer.from(sign(exp)), got = Buffer.from(mac);
  return want.length === got.length && crypto.timingSafeEqual(want, got);
}
const isLocal = req => /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || "");
function sessionCookie(req) {
  const exp = Math.floor(Date.now() / 1000) + TTL;
  return `${COOKIE}=${exp}.${sign(exp)}; Path=/; Max-Age=${TTL}; HttpOnly; SameSite=Strict${isLocal(req) ? "" : "; Secure"}`;
}
const clearCookie = req => `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict${isLocal(req) ? "" : "; Secure"}`;

// Счётчик неудач и последний принятый код хранятся в памяти процесса.
const fails = new Map(); let lastStep = 0;
const who = req => String(req.headers["x-real-ip"] || req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "?").split(",")[0].trim();
function lockedFor(req) {
  const f = fails.get(who(req));
  if (!f || f.n < MAX_FAILS) return 0;
  const left = f.at + LOCK_MS - Date.now();
  if (left <= 0) { fails.delete(who(req)); return 0; }
  return Math.ceil(left / 60000);
}
function noteFail(req) {
  if (fails.size > 5000) fails.clear();
  const f = fails.get(who(req)) || { n: 0 }; f.n++; f.at = Date.now(); fails.set(who(req), f);
}
function login(req, password, code) {
  const passOk = checkPassword(password, env("ADMIN_PASSWORD_HASH"));
  const step = matchTotp(code, env("ADMIN_TOTP_SECRET"));
  if (!passOk || !step || step <= lastStep) { noteFail(req); return false; }
  lastStep = step; fails.delete(who(req)); // один код срабатывает один раз
  return true;
}

function sameOrigin(req) {
  const o = req.headers.origin;
  if (!o) return true;
  try { return new URL(o).host === req.headers.host; } catch { return false; }
}
async function readJson(req) {
  if (!/^application\/json\b/.test(req.headers["content-type"] || "")) return null;
  try {
    if (req.body !== undefined) return typeof req.body === "string" ? JSON.parse(req.body) : req.body; // Vercel
    let s = "";
    for await (const part of req) { s += part; if (s.length > 10000) return null; }
    return JSON.parse(s);
  } catch { return null; }
}
function json(res, status, data) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(data));
}

module.exports = { ready, hashPassword, newTotpSecret, totp, matchTotp, isAuthed, sessionCookie, clearCookie, lockedFor, login, sameOrigin, readJson, json };
