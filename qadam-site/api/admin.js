// Страница /admin. Без входа сервер отдаёт только форму входа.
const auth = require("./_auth.js"), pages = require("./_pages.js");

module.exports = (req, res) => {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Content-Security-Policy", "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");
  if (!auth.ready()) { res.statusCode = 503; return res.end(pages.notReady); }
  res.statusCode = 200;
  res.end(auth.isAuthed(req) ? pages.panel : pages.login);
};
