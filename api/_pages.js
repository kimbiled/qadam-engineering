// HTML закрытой части. Панель отдаётся только после входа (см. admin.js).
const page = (title, body, scripts = []) => `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${title}</title>
<link rel="icon" href="/img/icon.svg">
<link rel="stylesheet" href="/panel/panel.css">
${scripts.map(s => `<script src="${s}" defer></script>`).join("\n")}
</head>
<body>
${body}
</body>
</html>`;

const LOGO = '<img src="/img/logo.svg" alt="Qadam Engineering" width="176" height="48">';
const gate = inner => `<main class="gate"><a class="logo" href="/">${LOGO}</a>${inner}</main>`;
const CODE = '<input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="7" required>';

const login = page("Вход, Qadam Engineering", gate(`
<h1>Вход</h1>
<form data-api="/api/login">
<label>Пароль<input name="password" type="password" autocomplete="current-password" maxlength="200" required autofocus></label>
<label>Код из приложения${CODE}</label>
<p class="err" role="alert" data-err hidden></p>
<button class="go">Войти</button>
</form>`), ["/panel/login.js"]);

const setup = (qr, secret) => page("Настройка входа, Qadam Engineering", gate(`
<h1>Настройка входа</h1>
<p>Делается один раз. Пароль видите только вы, на сайте хранится его хеш.</p>
<form data-api="/api/setup">
<label>Придумайте пароль, от 10 символов<input name="password" type="password" autocomplete="new-password" minlength="10" maxlength="200" required></label>
<label>Пароль ещё раз<input name="again" type="password" autocomplete="new-password" maxlength="200" required></label>
<div class="qr">${qr}<div><p>Откройте на телефоне Google Authenticator или Microsoft Authenticator, нажмите «плюс» и наведите камеру на код.</p>
<details><summary>Ввести ключ вручную</summary><code>${secret}</code></details></div></div>
<label>Шесть цифр из приложения${CODE}</label>
<p class="err" role="alert" data-err hidden></p>
<button class="go">Сохранить и войти</button>
</form>`), ["/panel/login.js"]);

const notReady = page("Вход не настроен", gate("<h1>Вход не настроен</h1><p>На сервере не заданы пароль и ключ для кодов.</p>"));

const field = (attr, label, extra = "") => `<label>${label}<input ${attr} ${extra}></label>`;
const d = (k, label, extra) => field(`data-d="${k}"`, label, extra);
const r = (k, label, extra) => field(`data-r="${k}"`, label, extra);

const panel = page("Счета, Qadam Engineering", `
<header class="top">
<a class="logo" href="/">${LOGO}</a>
<button type="button" class="link" data-req-open>Реквизиты</button>
<button type="button" class="link" data-logout>Выйти</button>
</header>
<main class="desk">
<section class="pick" aria-labelledby="pick-h">
<h2 id="pick-h">Материалы</h2>
<details class="paste">
<summary>Вставить заявку из WhatsApp</summary>
<label>Текст заявки целиком<textarea data-paste rows="7"></textarea></label>
<button type="button" class="btn" data-parse>Заполнить по заявке</button>
</details>
<div class="note" role="status" data-note hidden></div>
<label class="find"><span class="vh">Найти материал</span><input type="search" data-find placeholder="Найти материал"></label>
<div data-catalog></div>
<p data-none hidden>Ничего не нашлось.</p>
</section>

<section class="sheet" aria-labelledby="sheet-h">
<h1 id="sheet-h" class="vh">Документ</h1>
<fieldset class="kind"><legend class="vh">Вид документа</legend>
<label><input type="radio" name="kind" value="invoice"><span>Счёт на оплату</span></label>
<label><input type="radio" name="kind" value="offer"><span>Коммерческое предложение</span></label>
</fieldset>
<div class="cols">
${d("no", "Номер", 'maxlength="20"')}
${d("date", "Дата", 'type="date"')}
</div>
<h2>Кому</h2>
<div class="cols">
${d("buyer", "Организация или имя", 'maxlength="160"')}
${d("bin", "БИН или ИИН", 'inputmode="numeric" maxlength="14"')}
${d("address", "Адрес", 'maxlength="200"')}
${d("phone", "Телефон", 'type="tel" maxlength="40"')}
</div>
<h2>Состав</h2>
<div class="rows">
<div class="rowhead" aria-hidden="true"><span>№</span><span>Наименование</span><span>Кол-во</span><span>Ед.</span><span>Цена, ₸</span><span>Сумма, ₸</span><span></span></div>
<ol data-rows></ol>
<p class="empty" data-empty>Выберите материалы из списка или вставьте заявку.</p>
<button type="button" class="btn" data-own>Добавить свою строку</button>
<p class="sum"><span>Итого</span><b data-total></b></p>
<p class="vat" data-vat></p>
</div>
<details class="more">
<summary>Объект, основание и условия</summary>
<div class="cols">
${d("object", "Объект или комплект", 'maxlength="160"')}
${d("basis", "Основание: договор, чертёж", 'maxlength="160"')}
${d("make", "Изготовление", 'maxlength="160"')}
${d("delivery", "Доставка", 'maxlength="160"')}
${d("pay", "Оплата", 'maxlength="160"')}
${d("until", "Действует до", 'type="date"')}
</div>
</details>
<div class="err" role="alert" tabindex="-1" data-errors hidden></div>
<div class="acts">
<button type="button" class="go" data-pdf>Скачать PDF</button>
<button type="button" class="btn" data-share hidden>Отправить</button>
<button type="button" class="link" data-new>Новый документ</button>
</div>
</section>
</main>

<dialog class="req" aria-labelledby="req-h">
<form method="dialog" data-req-form>
<h2 id="req-h">Реквизиты</h2>
<p>Печатаются в документах. Хранятся в этом браузере.</p>
<div class="cols">
${r("company", "Название", 'maxlength="120"')}
${r("bin", "БИН", 'inputmode="numeric" maxlength="14"')}
${r("address", "Юридический адрес", 'maxlength="200"')}
${r("bank", "Банк", 'maxlength="120"')}
${r("iik", "ИИК (счёт, начинается с KZ)", 'maxlength="26" autocapitalize="characters" spellcheck="false"')}
${r("bik", "БИК", 'maxlength="11" autocapitalize="characters" spellcheck="false"')}
${r("kbe", "Кбе", 'inputmode="numeric" maxlength="2"')}
${r("knp", "КНП", 'inputmode="numeric" maxlength="3"')}
<label>НДС<select data-r="vat"><option value="">Выберите</option><option value="none">Без НДС</option><option value="incl">НДС 16% уже в цене</option></select></label>
${r("post", "Должность подписанта", 'maxlength="60"')}
${r("signer", "Фамилия и инициалы подписанта", 'maxlength="80"')}
${r("contact", "Кто отвечает по заказам", 'maxlength="80"')}
${r("phone", "Телефон", 'type="tel" maxlength="40"')}
${r("email", "Почта", 'maxlength="80"')}
</div>
<div class="acts"><button class="go">Сохранить</button><button type="button" class="link" data-req-close>Отмена</button></div>
</form>
</dialog>`, ["/config.js", "/panel/catalog.js", "/panel/vendor/pdfmake.min.js", "/panel/invoice.js", "/panel/panel.js"]);

module.exports = { login, setup, notReady, panel };
