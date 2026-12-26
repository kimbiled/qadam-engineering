// Локальный запуск сайта вместе с /admin:  node server.js
// Первый заход на /admin предложит задать пароль и привязать телефон. Секреты лягут в .env.local (в git не попадает).
const http = require("http"), fs = require("fs"), path = require("path");
const SITE = path.join(__dirname, "qadam-site"), PORT = Number(process.env.PORT) || 4173;
const ENV = process.env.ENV_FILE || path.join(__dirname, ".env.local");

if (fs.existsSync(ENV)) for (const line of fs.readFileSync(ENV, "utf8").split("\n")) {
  const m = line.match(/^([A-Z_]+)=(.*)$/); if (m) process.env[m[1]] = m[2];
}
const auth = require(path.join(SITE, "api/_auth.js")), pages = require(path.join(SITE, "api/_pages.js"));
const qrcode = require("./tools/qrcode.js");
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".ttf": "font/ttf", ".txt": "text/plain; charset=utf-8" };
let pending = ""; // секрет, который сейчас показан на странице настройки

function setupPage(res) {
  pending ||= auth.newTotpSecret(); // перезагрузка страницы не меняет код на экране
  const qr = qrcode(0, "M"); qr.addData(`otpauth://totp/Qadam%20Engineering:admin?secret=${pending}&issuer=Qadam%20Engineering`); qr.make();
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Frame-Options": "DENY" });
  res.end(pages.setup(qr.createSvgTag({ cellSize: 4, margin: 8, scalable: true }), pending.match(/.{4}/g).join(" ")));
}
async function setup(req, res) {
  const b = await auth.readJson(req);
  if (req.method !== "POST" || !req.headers.origin || !auth.sameOrigin(req) || !b) return auth.json(res, 400, { error: "Не удалось прочитать запрос." });
  if (String(b.password || "").length < 10) return auth.json(res, 400, { error: "Пароль короче 10 символов." });
  if (!pending || !auth.matchTotp(String(b.code || "").replace(/\s/g, ""), pending)) return auth.json(res, 400, { error: "Код не подошёл. Возьмите свежий код из приложения." });
  const vars = { ADMIN_PASSWORD_HASH: auth.hashPassword(b.password), ADMIN_TOTP_SECRET: pending, SESSION_SECRET: require("crypto").randomBytes(32).toString("hex") };
  fs.writeFileSync(ENV, Object.entries(vars).map(([k, v]) => `${k}=${v}\n`).join(""), { mode: 0o600, flag: "wx" });
  Object.assign(process.env, vars); pending = "";
  res.setHeader("Set-Cookie", auth.sessionCookie(req));
  auth.json(res, 200, { ok: true });
}

http.createServer(async (req, res) => {
  try {
    // только свой компьютер: чужое имя хоста значит подмену адреса
    if (!new RegExp(`^(localhost|127\\.0\\.0\\.1):${PORT}$`).test(req.headers.host || "")) { res.writeHead(403); return res.end(); }
    const url = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    if (url === "/admin") return auth.ready() ? require(path.join(SITE, "api/admin.js"))(req, res) : setupPage(res);
    if (url === "/api/setup" && !auth.ready()) return await setup(req, res);
    const fn = url.match(/^\/api\/(login|logout|admin)$/);
    if (fn) return await require(path.join(SITE, `api/${fn[1]}.js`))(req, res);
    const file = path.join(SITE, url === "/" ? "index.html" : url);
    if (!file.startsWith(SITE + path.sep) || file.toLowerCase().startsWith(path.join(SITE, "api").toLowerCase() + path.sep) || !TYPES[path.extname(file)] || !fs.existsSync(file)) { res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }); return res.end("Нет такой страницы"); }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)], "Cache-Control": "no-store" });
    fs.createReadStream(file).pipe(res);
  } catch (e) {
    console.error(e); if (!res.headersSent) res.writeHead(500); res.end();
  }
}).listen(PORT, "127.0.0.1", () => console.log(`http://localhost:${PORT}  и  http://localhost:${PORT}/admin`));
