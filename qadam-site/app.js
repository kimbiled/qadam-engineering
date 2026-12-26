(() => {
  const C = window.QADAM || {}, KEY = "qadam-order";
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const goods = new Map($$(".item").map(el => [el.dataset.id, {
    el, name: el.dataset.name, price: +el.dataset.price, unit: el.dataset.unit, step: +el.dataset.step
  }]));
  const money = n => n.toLocaleString("ru-RU") + "\u00a0₸";
  const dlg = $(".order"), live = $("[data-live]");

  let order = {};
  try {
    for (const [id, n] of Object.entries(JSON.parse(localStorage.getItem(KEY)) || {}))
      if (goods.has(id) && Number.isInteger(n) && n > 0) order[id] = n;
  } catch { order = {}; }

  const total = () => Object.entries(order).reduce((s, [id, n]) => s + goods.get(id).price * n, 0);

  function set(id, n) {
    n = Math.min(999999, Math.max(0, Math.floor(n) || 0));
    if (n) order[id] = n; else delete order[id];
    try { localStorage.setItem(KEY, JSON.stringify(order)); } catch { /* приватный режим */ }
    render();
  }

  function line(id) {
    const g = goods.get(id), li = document.createElement("li");
    li.dataset.line = id;
    const b = document.createElement("b"); b.textContent = g.name;
    const s = document.createElement("small");
    const step = $(`[data-control="${id}"] .step`).cloneNode(true); step.hidden = false;
    li.append(b, s, step);
    return li;
  }

  function render() {
    const ids = Object.keys(order), box = $("[data-lines]");
    $$("[data-line]", box).forEach(li => { if (!order[li.dataset.line]) li.remove(); });
    ids.forEach(id => { if (!$(`[data-line="${id}"]`, box)) box.append(line(id)); });
    ids.forEach(id => {
      const g = goods.get(id);
      $(`[data-line="${id}"] small`, box).textContent = `${money(g.price)} за ${g.unit}, сумма ${money(g.price * order[id])}`;
    });
    $$("[data-control]").forEach(c => {
      const n = order[c.dataset.control];
      $(".add", c).hidden = !!n; $(".step", c).hidden = !n;
    });
    $$("[data-input]").forEach(i => { if (order[i.dataset.input] && i !== document.activeElement) i.value = order[i.dataset.input]; });
    $("[data-count]").textContent = ids.length;
    $(".cart").classList.toggle("on", ids.length > 0);
    $("[data-empty]").hidden = ids.length > 0; $("[data-full]").hidden = !ids.length;
    $("[data-total]").textContent = money(total());
    link();
  }

  function text() {
    const f = k => $(`[data-f="${k}"]`).value.trim();
    const rows = Object.entries(order).map(([id, n], i) => {
      const g = goods.get(id);
      return `${i + 1}. ${g.name}: ${n.toLocaleString("ru-RU")} ${g.unit} × ${money(g.price)} = ${money(g.price * n)}`;
    });
    const about = [["Заказчик", f("who")], ["Телефон", f("tel")], ["Комментарий", f("note")]]
      .filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`);
    return ["Заявка QADAM ENGINEERING", "", ...rows, "", "Итого: " + money(total()), ...about].join("\n");
  }

  const wa = String(C.whatsapp || "").replace(/\D/g, "");
  function link() {
    const t = text();
    if (wa) $("[data-wa]").href = `https://wa.me/${wa}?text=${encodeURIComponent(t)}`;
    if (C.email) $("[data-mail]").href = `mailto:${C.email}?subject=${encodeURIComponent("Заявка с сайта")}&body=${encodeURIComponent(t.replace(/\n/g, "\r\n"))}`;
  }

  document.addEventListener("click", e => {
    const t = e.target.closest("button"); if (!t) return;
    const d = t.dataset;
    if (d.add) {
      const g = goods.get(d.add); set(d.add, g.step);
      live.textContent = `${g.name}: добавлено в заявку`;
      $("[data-inc]", t.parentElement).focus({ preventScroll: true }); // не поле: на телефоне выскочит клавиатура
    } else if (d.inc) { document.activeElement.blur?.(); set(d.inc, (order[d.inc] || 0) + goods.get(d.inc).step); }
    else if (d.dec) { document.activeElement.blur?.(); set(d.dec, (order[d.dec] || 0) - goods.get(d.dec).step); }
    else if ("open" in d) dlg.showModal();
    else if ("close" in d) dlg.close();
    else if ("clear" in d) { order = {}; set("", 0); }
    else if ("copy" in d) copy(t);
  });
  dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
  document.addEventListener("change", e => { const id = e.target.dataset.input; if (id) { set(id, +e.target.value); if (order[id]) e.target.value = order[id]; } });
  dlg.addEventListener("input", link);

  async function copy(btn) {
    let ok = true;
    try { await navigator.clipboard.writeText(text()); }
    catch {
      const a = document.createElement("textarea"); a.value = text(); dlg.append(a); a.select();
      ok = document.execCommand("copy"); a.remove();
    }
    btn.textContent = ok ? "Заявка скопирована" : "Не удалось скопировать";
    setTimeout(() => { btn.textContent = "Скопировать заявку"; }, 2500);
  }

  // поиск
  const norm = s => s.toLowerCase().replace(/ё/g, "е").replace(/[\s\-×*,]+/g, "");
  $("[data-search]").addEventListener("input", e => {
    const words = e.target.value.trim().split(/\s+/).map(norm).filter(Boolean);
    let any = false;
    $$(".group").forEach(g => {
      let shown = 0; const head = norm($("h3", g).textContent);
      $$(".item", g).forEach(el => {
        const hay = norm(el.dataset.name + " " + $(".info p", el).textContent) + head;
        el.hidden = !words.every(w => hay.includes(w)); if (!el.hidden) shown++;
      });
      g.hidden = !shown; any ||= shown > 0;
    });
    $("[data-none]").hidden = any;
  });

  // текущий раздел
  const tabs = $$(".rail a"); let now = "", queued = false;
  function spy() {
    queued = false;
    const seen = $$(".group:not([hidden])"); if (!seen.length) return;
    const cur = (seen.filter(g => g.getBoundingClientRect().top < innerHeight * .35).pop() || seen[0]).id;
    if (cur === now) return;
    now = cur;
    tabs.forEach(a => {
      const on = a.hash === "#" + cur;
      on ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current");
      if (on && innerWidth <= 900) a.closest("ul").scrollTo({ left: a.offsetLeft - 16, behavior: "smooth" });
    });
  }
  addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(spy); } }, { passive: true });
  spy();

  // контакты
  const contact = (k, href, label) => {
    const row = $(`[data-contact="${k}"]`), a = document.createElement("a");
    a.href = href; a.textContent = label; $("dd", row).append(a); row.hidden = false;
  };
  if (C.phone) contact("phone", "tel:" + C.phone.replace(/[^\d+]/g, ""), C.phone);
  if (C.email) {
    contact("email", "mailto:" + C.email, C.email);
    $("[data-mail]").hidden = false; $("[data-hint]").hidden = true;
  }
  if (wa) {
    contact("whatsapp", "https://wa.me/" + wa, C.phone ? "Написать" : "+" + wa);
    $("[data-wa]").hidden = false; $("[data-hint]").hidden = true;
  }
  render();
})();
