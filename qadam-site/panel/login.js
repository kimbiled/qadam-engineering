// Формы входа и первой настройки.
const form = document.querySelector("form[data-api]"), err = form.querySelector("[data-err]");
const fail = text => { err.textContent = text; err.hidden = false; };

form.addEventListener("submit", async e => {
  e.preventDefault();
  err.hidden = true;
  const data = Object.fromEntries(new FormData(form)), btn = form.querySelector("button");
  if ("again" in data && data.again !== data.password) return fail("Пароли не совпадают.");
  delete data.again;
  btn.disabled = true;
  try {
    const res = await fetch(form.dataset.api, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
    if (res.ok) return location.replace("/admin");
    fail((await res.json()).error);
  } catch { fail("Нет связи с сервером. Проверьте интернет и попробуйте ещё раз."); }
  btn.disabled = false;
  form.elements.code.value = ""; form.elements.code.focus();
});
