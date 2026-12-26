const auth = require("./_auth.js");

module.exports = (req, res) => {
  if (req.method !== "POST" || !auth.sameOrigin(req)) return auth.json(res, 405, { error: "Только POST" });
  res.setHeader("Set-Cookie", auth.clearCookie(req));
  auth.json(res, 200, { ok: true });
};
