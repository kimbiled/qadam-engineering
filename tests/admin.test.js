// Проверки входа и счёта:  node --test
const test = require("node:test"), assert = require("node:assert/strict");
const auth = require("../qadam-site/api/_auth.js"), D = require("../qadam-site/panel/invoice.js");

const req = (extra = {}) => ({ headers: { host: "localhost:4174", ...extra }, socket: { remoteAddress: extra.ip || "10.0.0.1" } });
const SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"; // ключ из примеров RFC 6238

test("одноразовый код совпадает с примерами RFC 6238", () => {
  for (const [time, code] of [[59, "287082"], [1111111109, "081804"], [1234567890, "005924"], [2000000000, "279037"]]) {
    assert.equal(auth.totp(SECRET, Math.floor(time / 30)), code);
    assert.ok(auth.matchTotp(code, SECRET, time * 1000));
    assert.equal(auth.matchTotp(code, SECRET, (time + 120) * 1000), 0, "старый код не подходит");
  }
});

test("вход: пароль и код вместе, код один раз, блокировка, подделка cookie", () => {
  process.env.ADMIN_PASSWORD_HASH = auth.hashPassword("test-only-password");
  process.env.ADMIN_TOTP_SECRET = SECRET; process.env.SESSION_SECRET = "test-session-secret";
  const code = () => auth.totp(SECRET, Math.floor(Date.now() / 30000));
  assert.equal(auth.login(req(), "wrong-password", code()), false);
  assert.equal(auth.login(req(), "test-only-password", "000000") && code() !== "000000", false);
  const used = code();
  assert.equal(auth.login(req(), "test-only-password", used), true);
  assert.equal(auth.login(req(), "test-only-password", used), false, "повтор того же кода");

  const cookie = auth.sessionCookie(req()).split(";")[0];
  assert.equal(auth.isAuthed(req({ cookie })), true);
  assert.equal(auth.isAuthed(req()), false);
  assert.equal(auth.isAuthed(req({ cookie: cookie.replace(/=(\d+)/, (_, n) => "=" + (+n + 9999)) })), false, "сдвинутый срок");
  assert.equal(auth.isAuthed(req({ cookie: "qadam_admin=1." + cookie.split(".")[1] })), false, "истёкшая");
  assert.match(auth.sessionCookie(req({ host: "example.test" })), /HttpOnly; SameSite=Strict; Secure/);
  process.env.ADMIN_PASSWORD_HASH = auth.hashPassword("another-test-password");
  assert.equal(auth.isAuthed(req({ cookie })), false, "после смены пароля старый вход не действует");

  const bad = req({ ip: "10.0.0.9" });
  for (let i = 0; i < 5; i++) { assert.equal(auth.lockedFor(bad), 0); auth.login(bad, "nope", "123456"); }
  assert.ok(auth.lockedFor(bad) > 0);
  assert.equal(auth.sameOrigin(req({ origin: "https://evil.test" })), false);
});

test("суммы и НДС", () => {
  const rows = [{ qty: 400, price: 428 }, { qty: 2, price: 370 }, { qty: 1.5, price: 99.99 }];
  assert.equal(D.lineSum(rows[2]), 14999); // 149,985 округляется до 149,99
  assert.equal(D.total(rows), 17120000 + 74000 + 14999);
  assert.equal(D.vatOf(11600), 1600);
  assert.equal(D.money(17194000), "171\u00a0940");
  assert.equal(D.money(14999), "149,99");
});

test("сумма прописью", () => {
  const w = n => D.words(Math.round(n * 100));
  assert.equal(w(171940), "Сто семьдесят одна тысяча девятьсот сорок тенге 00 тиын");
  assert.equal(w(1610), "Одна тысяча шестьсот десять тенге 00 тиын");
  assert.equal(w(2002012.05), "Два миллиона две тысячи двенадцать тенге 05 тиын");
  assert.equal(w(11000), "Одиннадцать тысяч тенге 00 тиын");
  assert.equal(w(1000000), "Один миллион тенге 00 тиын");
  assert.equal(w(5021114), "Пять миллионов двадцать одна тысяча сто четырнадцать тенге 00 тиын");
  assert.equal(w(0), "Ноль тенге 00 тиын");
});

test("заявка с сайта", () => {
  const items = [{ id: "mesh", name: "Сетка базальтовая", price: 428 }, { id: "nails", name: "Гвозди 3,0 × 70 мм", price: 610 }, { id: "canvas", name: "Ткань брезентовая 350 г", price: 1650 }, { id: "kr1", name: "Каркас арматурный КР-1", price: 1610 }];
  const text = "Заявка Qadam Engineering\n\n1. Сетка базальтовая: 1\u00a0200 м² × 428\u00a0₸ = 513\u00a0600\u00a0₸\n2. Гвозди 3,0 × 70 мм: 20 кг × 610 ₸ = 12 200 ₸\n3. Ткань брезентовая 350 г: 3 пог. м × 1 650 ₸ = 4 950 ₸\n4. Каркас арматурный КР-1: 10 шт × 1 ₸ = 10 ₸\n5. Цемент: 2 мешка × 10 ₸ = 20 ₸\n\nИтого: 1 ₸\nЗаказчик: ТОО «Пример»\nТелефон: 000\nКомментарий: до пятницы";
  const o = D.parseOrder(text, items);
  assert.deepEqual(o.rows, [{ id: "mesh", qty: 1200 }, { id: "nails", qty: 20 }, { id: "canvas", qty: 3 }, { id: "kr1", qty: 10 }]);
  assert.deepEqual(o.changed, ["Каркас арматурный КР-1"], "исправленная заказчиком цена замечена");
  assert.equal(o.unknown.length, 1);
  assert.deepEqual([o.buyer, o.phone, o.note], ["ТОО «Пример»", "000", "до пятницы"]);
});

test("проверка полей и ИИК", () => {
  assert.ok(D.ibanOk("KZ86 125K ZT50 0410 0100")); // пример из реестра IBAN
  assert.ok(!D.ibanOk("KZ86125KZT5004100101"));
  const doc = { type: "invoice", no: "1", date: "2026-01-31", buyer: "ТОО «Пример»", bin: "", rows: [{ name: "Гайка", unit: "шт", qty: 1, price: 10 }] };
  const ok = { company: "ТОО", bin: "123456789012", vat: "none", bank: "Банк", iik: "KZ86125KZT5004100100", bik: "ABCDKZKA", kbe: "17" };
  assert.deepEqual(D.check(doc, ok), []);
  assert.deepEqual(D.check(doc, { ...ok, iik: "", vat: "" }).map(e => e.at), ["r:vat", "r:iik"]);
  assert.deepEqual(D.check({ ...doc, type: "offer" }, { ...ok, iik: "", bank: "" }), [], "для предложения банк не нужен");
  assert.equal(D.fileName({ ...doc, no: "12/26" }), "Счёт на оплату 12-26 от 31.01.2026.pdf");
});

test("второй документ не наследует разметку первого", () => {
  const doc = { type: "invoice", no: "1", date: "2026-01-31", buyer: "ТОО «Пример»", rows: [{ name: "Гайка", unit: "шт", qty: 1, price: 10 }] };
  const make = () => D.definition(doc, { company: "ТОО", bin: "123456789012", vat: "none" }, "<svg/>");
  const a = make(), b = make();
  assert.notEqual(a.header.stack[1], b.header.stack[1]);
  assert.notEqual(a.footer(1, 1).stack[0], a.footer(2, 2).stack[0]);
  assert.deepEqual(a.header, b.header);
});
