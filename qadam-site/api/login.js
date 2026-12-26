const auth = require("./_auth.js");

module.exports = async (req, res) => {
  if (req.method !== "POST") return auth.json(res, 405, { error: "Только POST" });
  if (!auth.ready()) return auth.json(res, 503, { error: "Вход ещё не настроен." });
  if (!auth.sameOrigin(req)) return auth.json(res, 403, { error: "Запрос с другого сайта отклонён." });
  const wait = auth.lockedFor(req);
  if (wait) return auth.json(res, 429, { error: `Слишком много попыток. Попробуйте через ${wait} мин.` });
  const body = await auth.readJson(req);
  if (!body) return auth.json(res, 400, { error: "Не удалось прочитать запрос." });
  const password = String(body.password || "").slice(0, 200), code = String(body.code || "").replace(/\s/g, "");
  if (!auth.login(req, password, code)) return auth.json(res, 401, { error: "Пароль или код не подошёл. Код меняется каждые 30 секунд, возьмите свежий." });
  res.setHeader("Set-Cookie", auth.sessionCookie(req));
  auth.json(res, 200, { ok: true });
};
