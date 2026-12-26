// Панель: выбор материалов и сборка документа.
(() => {
  const D = window.QadamDoc, CATALOG = window.CATALOG || [], SITE = window.QADAM || {};
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const load = (store, key) => { try { return JSON.parse(store.getItem(key)) || {}; } catch { return {}; } };
  const save = (store, key, v) => { try { store.setItem(key, JSON.stringify(v)); } catch { /* хранилище закрыто */ } };

  const items = CATALOG.flatMap(g => g.items), goods = new Map(items.map(i => [i.id, i]));
  let req = {
    company: "ТОО «Qadam Engineering»", bin: "260840002334", address: "", bank: "", iik: "", bik: "", kbe: "17", knp: "710",
    vat: "", post: "Директор", signer: "", contact: "", phone: SITE.phone || "", email: SITE.email || "", ...load(localStorage, "qadam-req")
  };
  const last = { invoice: 0, offer: 0, ...load(localStorage, "qadam-last") };
  const nextNo = type => String(last[type] + 1);
  const today = () => { const t = new Date(), p = n => String(n).padStart(2, "0"); return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`; };
  const fresh = type => ({ type, no: nextNo(type), date: today(), buyer: "", bin: "", address: "", phone: "", object: "", basis: "", make: "", delivery: "", pay: "", until: "", rows: [] });
  const draft = load(sessionStorage, "qadam-draft");
  let doc = Array.isArray(draft.rows) ? { ...fresh(draft.type), ...draft } : fresh("invoice");

  // ---------- каталог ----------
  const listed = new Map();
  for (const g of CATALOG) {
    const ul = el("ul");
    for (const i of g.items) {
      const mark = el("span", { className: "mark" });
      const btn = el("button", { type: "button" }, el("span", { className: "nm" }, el("b", { textContent: i.name }), el("small", { textContent: i.info })),
        el("span", { className: "pr", textContent: `${D.money(i.price * 100)}\u00a0₸ / ${i.unit}` }), mark);
      btn.addEventListener("click", () => add(i));
      const li = el("li", {}, btn); ul.append(li); listed.set(i.id, { li, btn, mark });
    }
    $("[data-catalog]").append(el("section", { className: "grp" }, el("h3", { textContent: g.name }), ul));
  }
  const norm = s => s.toLowerCase().replace(/ё/g, "е").replace(/[\s\-×*,]+/g, "");
  $("[data-find]").addEventListener("input", e => {
    const want = e.target.value.trim().split(/\s+/).map(norm).filter(Boolean);
    for (const i of items) listed.get(i.id).li.hidden = !want.every(w => norm(i.name + i.info).includes(w));
    $$(".grp").forEach(g => { g.hidden = !$("li:not([hidden])", g); });
    $("[data-none]").hidden = $$(".grp").some(g => !g.hidden);
  });

  function add(i) {
    const row = doc.rows.find(r => r.id === i.id);
    if (row) row.qty = +row.qty + i.step;
    else doc.rows.push({ id: i.id, name: i.name, unit: D.shortUnit(i.unit), qty: i.step, price: i.price });
    drawRows();
  }

  // ---------- строки документа ----------
  function drawRows() {
    $("[data-rows]").replaceChildren(...doc.rows.map((r, n) => {
      const input = (key, label, props) => {
        const i = el("input", { value: r[key], ...props }); i.dataset.row = `${n}:${key}`; i.setAttribute("aria-label", `${label}, строка ${n + 1}`);
        i.addEventListener("input", () => { r[key] = i.type === "number" ? +i.value : i.value; sums(); });
        return i;
      };
      const del = el("button", { type: "button", className: "del", textContent: "×" });
      del.setAttribute("aria-label", `Убрать: ${r.name || "строка " + (n + 1)}`);
      del.addEventListener("click", () => { doc.rows.splice(n, 1); drawRows(); });
      return el("li", {}, el("span", { className: "n", textContent: n + 1 }), input("name", "Наименование", { className: "name", maxLength: 160 }),
        input("qty", "Количество", { type: "number", min: 0, step: "any", inputMode: "decimal" }), input("unit", "Единица", { className: "unit", maxLength: 12 }),
        input("price", "Цена", { type: "number", min: 0, step: "any", inputMode: "decimal" }), el("output", {}), del);
    }));
    sums();
  }
  function sums() {
    $$("[data-rows] output").forEach((o, n) => { o.textContent = D.money(D.lineSum(doc.rows[n])); });
    const t = D.total(doc.rows);
    $("[data-total]").textContent = D.money(t) + "\u00a0₸";
    $("[data-vat]").textContent = !t ? "" : req.vat === "incl" ? `В том числе НДС 16%: ${D.money(D.vatOf(t))}\u00a0₸` : req.vat === "none" ? "Без НДС" : "";
    $("[data-empty]").hidden = $(".rowhead").classList.toggle("off", !doc.rows.length) === false;
    const count = new Map(doc.rows.filter(r => r.id).map(r => [r.id, r.qty]));
    for (const [id, { btn, mark }] of listed) { btn.classList.toggle("on", count.has(id)); mark.textContent = count.has(id) ? D.money(count.get(id) * 100) : "+"; }
    keep();
  }
  const keep = () => { cached = null; save(sessionStorage, "qadam-draft", doc); };
  $("[data-own]").addEventListener("click", () => {
    doc.rows.push({ id: "", name: "", unit: "шт", qty: 1, price: 0 }); drawRows();
    $("[data-rows] li:last-child .name").focus();
  });

  // ---------- поля ----------
  function fill() {
    $$("[data-d]").forEach(i => { i.value = doc[i.dataset.d] ?? ""; });
    $(`[name="kind"][value="${doc.type}"]`).checked = true;
    drawRows();
  }
  $$("[data-d]").forEach(i => i.addEventListener("input", () => { doc[i.dataset.d] = i.value; keep(); }));
  $$('[name="kind"]').forEach(i => i.addEventListener("change", () => {
    if (doc.no === nextNo(doc.type)) doc.no = nextNo(i.value);
    doc.type = i.value; showErrors([]); fill();
  }));
  $("[data-new]").addEventListener("click", () => { doc = fresh(doc.type); showErrors([]); note([]); $("[data-paste]").value = ""; fill(); $('[data-d="buyer"]').focus(); });

  // ---------- заявка из WhatsApp ----------
  function note(lines) { $("[data-note]").replaceChildren(...lines.map(t => el("p", { textContent: t }))); $("[data-note]").hidden = !lines.length; }
  $("[data-parse]").addEventListener("click", () => {
    const o = D.parseOrder($("[data-paste]").value, items);
    if (!o.rows.length) return note(["Не нашёл в тексте материалов. Скопируйте сообщение целиком, вместе с номерами строк.", ...o.unknown.map(l => `Не распознано: ${l}`)]);
    doc.rows = [];
    for (const r of o.rows) { const i = goods.get(r.id); doc.rows.push({ id: i.id, name: i.name, unit: D.shortUnit(i.unit), qty: r.qty, price: i.price }); }
    if (o.buyer) doc.buyer = o.buyer;
    if (o.phone) doc.phone = o.phone;
    fill();
    note([
      `Добавлено строк: ${o.rows.length}. Цены взяты из каталога.`,
      ...o.changed.map(n => `В заявке другая цена: ${n}`), ...o.unknown.map(l => `Не распознано: ${l}`),
      ...(o.note ? [`Комментарий заказчика: ${o.note}`] : [])
    ]);
  });

  // ---------- реквизиты ----------
  const dlg = $(".req");
  function openReq(at) { $$("[data-r]").forEach(i => { i.value = req[i.dataset.r] ?? ""; }); dlg.showModal(); if (at) $(`[data-r="${at}"]`).focus(); }
  $("[data-req-open]").addEventListener("click", () => openReq());
  $("[data-req-close]").addEventListener("click", () => dlg.close());
  $("[data-req-form]").addEventListener("submit", () => {
    $$("[data-r]").forEach(i => { req[i.dataset.r] = i.value.trim(); });
    save(localStorage, "qadam-req", req); sums();
    if (!$("[data-errors]").hidden) showErrors(D.check(doc, req));
  });

  // ---------- PDF ----------
  function showErrors(list) {
    const box = $("[data-errors]"); box.hidden = !list.length;
    $$("[aria-invalid]").forEach(i => i.removeAttribute("aria-invalid"));
    const mark = at => { const [k, a, b] = at.split(":"); return k === "d" ? $(`[data-d="${a}"]`) : k === "row" ? $(`[data-row="${a}:${b}"]`) : null; };
    list.forEach(e => mark(e.at)?.setAttribute("aria-invalid", "true"));
    box.replaceChildren(el("ul", {}, ...list.map(e => el("li", { textContent: e.text }))));
    const r = list.find(e => e.at.startsWith("r:"));
    if (r) { const b = el("button", { type: "button", className: "btn", textContent: "Заполнить реквизиты" }); b.addEventListener("click", () => openReq(r.at.slice(2))); box.append(b); }
  }
  const FONTS = { Inter: { normal: "Inter-Regular.ttf", bold: "Inter-Bold.ttf" } };
  let assets, cached = null;
  const get = async url => { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r; };
  const base64 = async url => { const b = new Uint8Array(await (await get(url)).arrayBuffer()); let s = ""; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
  async function build() {
    if (cached) return cached;
    assets ||= Promise.all([base64("/panel/fonts/Inter-Regular.ttf"), base64("/panel/fonts/Inter-Bold.ttf"), get("/img/logo.svg").then(r => r.text())]).catch(e => { assets = null; throw e; });
    const [regular, bold, logo] = await assets;
    const pdf = window.pdfMake.createPdf(D.definition(doc, req, logo), null, FONTS, { "Inter-Regular.ttf": regular, "Inter-Bold.ttf": bold });
    const blob = await new Promise((ok, no) => { setTimeout(() => no(new Error("PDF не собрался")), 20000); pdf.getBlob(ok); });
    return cached = new File([blob], D.fileName(doc), { type: "application/pdf" });
  }
  async function make(btn, use) {
    const bad = D.check(doc, req); showErrors(bad);
    if (bad.length) return $("[data-errors]").focus();
    const label = btn.textContent; btn.disabled = true; btn.textContent = "Собираю…";
    try {
      await use(await build());
      if (/^\d+$/.test(doc.no)) { last[doc.type] = Math.max(last[doc.type], +doc.no); save(localStorage, "qadam-last", last); }
    } catch (e) {
      if (e.name === "NotAllowedError") showErrors([{ at: "", text: "Файл готов. Нажмите «Отправить» ещё раз." }]);
      else if (e.name !== "AbortError") { console.error(e); showErrors([{ at: "", text: "Не получилось собрать PDF. Обновите страницу и попробуйте ещё раз, строки сохранятся." }]); }
    }
    btn.disabled = false; btn.textContent = label;
  }
  $("[data-pdf]").addEventListener("click", e => make(e.currentTarget, file => {
    const a = el("a", { href: URL.createObjectURL(file), download: file.name }); document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }));
  const share = $("[data-share]");
  share.hidden = !navigator.canShare?.({ files: [new File(["x"], "x.pdf", { type: "application/pdf" })] });
  share.addEventListener("click", () => make(share, file => navigator.share({ files: [file], title: file.name })));

  $("[data-logout]").addEventListener("click", async () => {
    const res = await fetch("/api/logout", { method: "POST" }).catch(() => null);
    if (!res?.ok) return showErrors([{ at: "", text: "Не удалось выйти: нет связи с сервером." }]);
    sessionStorage.removeItem("qadam-draft"); location.replace("/admin");
  });
  fill();
})();
