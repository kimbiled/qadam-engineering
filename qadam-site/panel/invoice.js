// Счёт и коммерческое предложение: суммы, разбор заявки, проверка полей
// и разметка PDF по бланку из брендбука (стр. 13).
(function (root, make) {
  if (typeof module === "object" && module.exports) module.exports = make(); else root.QadamDoc = make();
})(typeof self === "object" ? self : this, () => {
  const VAT = 16; // базовая ставка НДС с 2026 года

  // ---------- деньги: всё считается в тиынах, целыми числами ----------
  const lineSum = r => Math.round(Math.round((+r.qty || 0) * 1000) * Math.round((+r.price || 0) * 100) / 1000);
  const total = rows => rows.reduce((s, r) => s + lineSum(r), 0);
  const vatOf = t => Math.round(t * VAT / (100 + VAT));
  const number = (n, min = 0, max = 3) => n.toLocaleString("ru-RU", { minimumFractionDigits: min, maximumFractionDigits: max }).replace(/\s/g, "\u00a0");
  const money = t => { const f = t % 100 ? 2 : 0; return number(t / 100, f, f); };

  // ---------- сумма прописью ----------
  const ONES = ["", "один", "два", "три", "четыре", "пять", "шесть", "семь", "восемь", "девять"];
  const TEENS = ["десять", "одиннадцать", "двенадцать", "тринадцать", "четырнадцать", "пятнадцать", "шестнадцать", "семнадцать", "восемнадцать", "девятнадцать"];
  const TENS = ["", "", "двадцать", "тридцать", "сорок", "пятьдесят", "шестьдесят", "семьдесят", "восемьдесят", "девяносто"];
  const HUNDREDS = ["", "сто", "двести", "триста", "четыреста", "пятьсот", "шестьсот", "семьсот", "восемьсот", "девятьсот"];
  const SCALE = [["", "", ""], ["тысяча", "тысячи", "тысяч"], ["миллион", "миллиона", "миллионов"], ["миллиард", "миллиарда", "миллиардов"]];
  const plural = (n, f) => n % 100 > 10 && n % 100 < 20 ? f[2] : n % 10 === 1 ? f[0] : n % 10 > 1 && n % 10 < 5 ? f[1] : f[2];
  function triple(n, fem) {
    const t = n % 100, o = n % 10, out = [HUNDREDS[Math.floor(n / 100)]];
    if (t > 9 && t < 20) out.push(TEENS[t - 10]);
    else out.push(TENS[Math.floor(t / 10)], fem && o === 1 ? "одна" : fem && o === 2 ? "две" : ONES[o]);
    return out;
  }
  function words(t) {
    let n = Math.floor(t / 100); const parts = [];
    for (let i = 0; n; i++, n = Math.floor(n / 1000)) {
      const k = n % 1000;
      if (k) parts.unshift(...triple(k, i === 1), plural(k, SCALE[i]));
    }
    const s = parts.filter(Boolean).join(" ") || "ноль";
    return `${s[0].toUpperCase()}${s.slice(1)} тенге ${String(t % 100).padStart(2, "0")} тиын`;
  }

  // ---------- заявка с сайта ----------
  // Цены берутся из каталога: текст в WhatsApp заказчик может поправить перед отправкой.
  const norm = s => s.toLowerCase().replace(/ё/g, "е").replace(/\s+/g, " ").trim();
  const num = s => Number(s.replace(/\s/g, "").replace(",", "."));
  function parseOrder(text, items) {
    const byName = new Map(items.map(i => [norm(i.name), i]));
    const out = { rows: [], changed: [], unknown: [], buyer: "", phone: "", note: "" };
    for (const line of String(text).split(/\r?\n/)) {
      const about = line.match(/^\s*(Заказчик|Телефон|Комментарий):\s*(.+)$/i);
      if (about) { out[{ "заказчик": "buyer", "телефон": "phone", "комментарий": "note" }[about[1].toLowerCase()]] = about[2].trim(); continue; }
      if (!/^\s*\d+\.\s+\S/.test(line)) continue;
      const m = line.match(/^\s*\d+\.\s+(.+):\s+(\d[\d\s]*(?:,\d+)?)\s+(\S.*?)\s*[×xх*]\s*(\d[\d\s]*(?:,\d+)?)\s*₸/);
      const item = m && byName.get(norm(m[1])), qty = m && num(m[2]);
      if (!item || !(qty > 0)) { out.unknown.push(line.trim()); continue; }
      if (num(m[4]) !== item.price) out.changed.push(item.name);
      out.rows.push({ id: item.id, qty });
    }
    return out;
  }

  // ---------- проверка перед печатью ----------
  const digits = s => String(s || "").replace(/\s/g, "");
  function ibanOk(s) {
    s = digits(s).toUpperCase();
    if (!/^KZ\d{2}[0-9A-Z]{16}$/.test(s)) return false;
    let m = 0;
    for (const c of (s.slice(4) + s.slice(0, 4)).replace(/[A-Z]/g, c => c.charCodeAt(0) - 55)) m = (m * 10 + +c) % 97;
    return m === 1;
  }
  function check(doc, req) {
    const bad = [], add = (at, text) => bad.push({ at, text });
    if (!String(doc.no).trim()) add("d:no", "Укажите номер документа.");
    if (!doc.date) add("d:date", "Укажите дату.");
    if (!String(doc.buyer).trim()) add("d:buyer", "Укажите, кому документ.");
    if (digits(doc.bin) && !/^\d{12}$/.test(digits(doc.bin))) add("d:bin", "В БИН или ИИН заказчика должно быть 12 цифр.");
    if (!doc.rows.length) add("d:rows", "Добавьте хотя бы один материал.");
    doc.rows.forEach((r, i) => {
      if (!String(r.name).trim()) add(`row:${i}:name`, `Строка ${i + 1}: укажите название.`);
      if (!(+r.qty > 0)) add(`row:${i}:qty`, `Строка ${i + 1}: укажите количество.`);
      if (!(+r.price > 0)) add(`row:${i}:price`, `Строка ${i + 1}: укажите цену.`);
    });
    if (!String(req.company).trim()) add("r:company", "Реквизиты: укажите название.");
    if (!/^\d{12}$/.test(digits(req.bin))) add("r:bin", "Реквизиты: в БИН должно быть 12 цифр.");
    if (!req.vat) add("r:vat", "Реквизиты: выберите, работаете ли вы с НДС.");
    if (doc.type === "invoice") {
      if (!String(req.bank).trim()) add("r:bank", "Реквизиты: укажите банк.");
      if (!digits(req.iik)) add("r:iik", "Реквизиты: укажите ИИК.");
      else if (!ibanOk(req.iik)) add("r:iik", "Реквизиты: в ИИК опечатка, контрольная сумма не сходится.");
      if (!/^[A-Z0-9]{8}([A-Z0-9]{3})?$/i.test(digits(req.bik))) add("r:bik", "Реквизиты: в БИК должно быть 8 или 11 знаков.");
      if (!/^\d{2}$/.test(digits(req.kbe))) add("r:kbe", "Реквизиты: в Кбе должно быть 2 цифры.");
    }
    return bad;
  }

  // ---------- PDF ----------
  const MM = 72 / 25.4, PAGE = 595.28, SIDE = 18 * MM, WIDTH = PAGE - 2 * SIDE;
  const INK = "#101113", SIGNAL = "#FF340B", STEEL = "#E3E6E8", ZEBRA = "#F1F2F4", MUTED = "#55585C";
  const MONTHS = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
  const longDate = iso => { const [y, m, d] = String(iso).split("-").map(Number); return `${d}\u00a0${MONTHS[m - 1]} ${y}\u00a0г.`; };
  const clean = s => String(s ?? "").replace(/⌀/g, "Ø").trim(); // знака ⌀ в Inter нет
  // каждый раз новый объект: pdfmake дописывает в него координаты
  const rule = () => ({ canvas: [{ type: "line", x1: 0, y1: 0, x2: WIDTH, y2: 0, lineWidth: 1.5, lineColor: SIGNAL }] });
  const tight = { hLineWidth: () => 0, vLineWidth: () => 0, paddingLeft: () => 0, paddingRight: () => 8, paddingTop: () => 2.5, paddingBottom: () => 2.5 };
  const pairs = (rows, w) => ({ layout: tight, table: { widths: [w, "*"], body: rows.filter(([, v]) => clean(v)).map(([k, v, o]) => [{ text: k, ...(o || {}).k }, { text: clean(v), ...(o || {}).v }]) } });
  const FIGURES = { tnum: true, kern: false }; // иначе запятая слипается с цифрой
  const TITLES = { invoice: "Счёт на оплату", offer: "Коммерческое предложение" };

  function definition(doc, req, logo) {
    const invoice = doc.type === "invoice", sum = total(doc.rows), company = clean(req.company);
    const grey = { k: { color: MUTED } }, strong = { k: { color: MUTED }, v: { bold: true } }, head = { k: { bold: true } };
    const pad = doc.rows.length > 5 ? 4 : 8;
    const fill = i => i === 0 ? INK : i > doc.rows.length ? STEEL : i % 2 ? ZEBRA : "#FFFFFF";
    const right = (text, o) => ({ text, alignment: "right", noWrap: true, fontFeatures: FIGURES, ...o });

    const table = {
      margin: [0, 14, 0, 0],
      table: {
        headerRows: 1, keepWithHeaderRows: 1, dontBreakRows: doc.rows.length > 14, widths: [22, "*", 74, 66, 82],
        body: [
          [{ text: "№", alignment: "center" }, { text: "Наименование" }, right("Кол-во"), right("Цена, ₸"), right("Сумма, ₸")].map(c => ({ ...c, bold: true, color: "#FFFFFF", fontFeatures: undefined })),
          ...doc.rows.map((r, i) => [
            { text: i + 1, alignment: "center" }, { text: clean(r.name) },
            right(`${number(+r.qty)}\u00a0${clean(r.unit)}`.trim()), right(money(Math.round(+r.price * 100))), right(money(lineSum(r)))
          ]),
          [{ text: "" }, { text: "Итого, ₸", bold: true, colSpan: 3 }, {}, {}, right(money(sum), { bold: true })]
        ]
      },
      layout: {
        // линии в цвет строки закрывают щели между ячейками
        hLineWidth: () => 0, vLineWidth: i => i && i < 5 ? .6 : 0, vLineColor: (i, node, row) => fill(row),
        paddingLeft: () => 6, paddingRight: () => 6, paddingTop: () => pad, paddingBottom: () => pad, fillColor: fill
      }
    };

    const vatLine = req.vat === "incl" ? `В том числе НДС ${VAT}%: ${money(vatOf(sum))}\u00a0₸` : "Без НДС";
    const terms = [
      ["Цена и НДС", invoice ? "" : req.vat === "incl" ? `НДС ${VAT}% включён в цену` : "Без НДС", head],
      ["Изготовление", doc.make, head], ["Доставка", doc.delivery, head], ["Оплата", doc.pay, head],
      ["Срок действия", doc.until ? `до ${longDate(doc.until)} включительно` : "", head]
    ];
    const contact = [[req.contact], [req.phone, req.email]].map(l => l.map(clean).filter(Boolean).join("   /   ")).filter(Boolean);
    const has = rows => rows.some(([, v]) => clean(v));
    const h = text => ({ text, bold: true, fontSize: 13, margin: [0, 0, 0, 4] });

    const content = [
      { columns: [{ text: `${invoice ? "№" : "Исх. №"} ${clean(doc.no)} от ${longDate(doc.date)}` }, { text: `Кому  /  ${clean(doc.buyer)}`, alignment: "right" }], columnGap: 20, color: MUTED, fontSize: 9 },
      { text: invoice ? `${TITLES.invoice} №\u00a0${clean(doc.no)}` : TITLES.offer, bold: true, fontSize: 24, characterSpacing: -.4, margin: [0, 18, 0, 0] }
    ];
    if (clean(doc.object)) content.push({ text: clean(doc.object), fontSize: 12, margin: [0, 6, 0, 0] });
    if (clean(doc.basis)) content.push({ text: `Основание  /  ${clean(doc.basis)}`, fontFeatures: FIGURES, margin: [0, 8, 0, 0] });
    if (invoice) content.push({
      margin: [0, 16, 0, 0], columnGap: 20, columns: [
        { width: "54%", stack: [h("Получатель"), pairs([["Название", company, strong], ["БИН", digits(req.bin), grey], ["Банк", req.bank, grey], ["ИИК", digits(req.iik).toUpperCase(), strong], ["БИК", digits(req.bik).toUpperCase(), grey], [req.knp ? "Кбе/КНП" : "Кбе", [req.kbe, req.knp].map(clean).filter(Boolean).join(" / "), grey]], 56)] },
        { width: "*", stack: [h("Покупатель"), pairs([["Название", doc.buyer, strong], ["БИН/ИИН", digits(doc.bin), grey], ["Адрес", doc.address, grey], ["Телефон", doc.phone, grey]], 56)] }
      ]
    });
    content.push(table);
    const end = [];
    if (invoice) end.push({ margin: [0, 12, 0, 0], stack: [{ text: [{ text: "Всего к оплате: ", bold: true }, words(sum)] }, { text: vatLine, fontFeatures: FIGURES, margin: [0, 4, 0, 0] }] });
    if (has(terms)) end.push({ margin: [0, 18, 0, 0], stack: [h("Условия"), pairs(terms, 110)] });
    if (contact.length) end.push({ margin: [0, 16, 0, 0], stack: [{ text: "По вопросам заказа", bold: true, fontSize: 11, margin: [0, 0, 0, 4] }, ...contact.map(text => ({ text, margin: [0, 0, 0, 3] }))] });
    if (invoice) end.push({
      margin: [0, 26, 0, 0], columnGap: 10, columns: [
        { width: "auto", text: clean(req.post) || "Подпись" },
        { width: 150, canvas: [{ type: "line", x1: 0, y1: 11, x2: 150, y2: 11, lineWidth: .7, lineColor: INK }] },
        { width: "*", text: clean(req.signer) }
      ]
    });
    content.push({ unbreakable: true, stack: end });

    return {
      pageSize: "A4", pageMargins: [SIDE, 47 * MM, SIDE, 26 * MM],
      info: { title: fileName(doc).replace(/\.pdf$/, ""), author: company },
      defaultStyle: { font: "Inter", fontSize: 10, lineHeight: 1.2, color: INK },
      header: {
        margin: [SIDE, 18 * MM, SIDE, 0], stack: [
          { columns: [{ svg: logo, width: 144 }, { text: company, bold: true, fontSize: 11, alignment: "right", margin: [0, 25, 0, 0] }], margin: [0, 0, 0, 12] }, rule()
        ]
      },
      footer: (page, pages) => ({
        margin: [SIDE, 6 * MM, SIDE, 0], fontSize: 8.5, color: MUTED, stack: [rule(), {
          margin: [0, 8, 0, 0], columnGap: 20, columns: [
            { width: "*", text: [`${company}   /   БИН ${digits(req.bin)}`, clean(req.address)].filter(Boolean).join("     ") },
            { width: "auto", text: pages > 1 ? `${page} из ${pages}` : "" }
          ]
        }]
      }),
      content
    };
  }
  const shortUnit = u => ({ "рулон": "рул.", "мешок": "меш.", "набор": "наб." })[u] || u;
  const fileName = doc => `${TITLES[doc.type]} ${clean(doc.no)} от ${doc.date.split("-").reverse().join(".")}.pdf`.replace(/[\\/:*?"<>|]+/g, "-");

  return { lineSum, total, vatOf, money, words, parseOrder, ibanOk, check, definition, fileName, shortUnit };
});
