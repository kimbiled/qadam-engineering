"""Собирает qadam-site/index.html и список товаров для /admin.

Поменять цену, название или фото: правьте GROUPS ниже и запустите  python3 build.py
Телефон, WhatsApp и почта задаются в qadam-site/config.js, пересборка не нужна.
"""
import json
import re
from html import escape
from pathlib import Path

ROOT = Path(__file__).parent
OUT = ROOT / "qadam-site" / "index.html"
SRC = json.loads((ROOT / "photo-sources.json").read_text())
NKT = "https://nationalcatalog.kz/product/52815970"
COMMONS = "https://commons.wikimedia.org/wiki/File:"


# ---------- чертежи для позиций без подходящего фото ----------
def drawing(label, body):
    return (f'<svg class="draw" viewBox="0 0 320 240" role="img" aria-label="{escape(label)}">'
            f'{body}</svg>')


DRAW = {
    "anchor": drawing("Чертёж забивного анкера М10, длина 40 мм, диаметр 12 мм", """
<path class="ax" d="M36 112H270"/>
<path class="ln fill" d="M60 82H260V142H60Z"/>
<path class="hd" d="M60 90H150M60 134H150M150 90V134M150 98H222L236 112L222 126H150"/>
<path class="ln" d="M196 106H260M196 118H260M196 106V118"/>
<path class="th" d="M70 82V90M78 82V90M86 82V90M94 82V90M102 82V90M110 82V90M118 82V90M126 82V90M134 82V90M142 82V90M70 134V142M78 134V142M86 134V142M94 134V142M102 134V142M110 134V142M118 134V142M126 134V142M134 134V142M142 134V142"/>
<path class="dm" d="M60 150V184M260 150V184M60 178H260M55 183L65 173M255 183L265 173"/><text class="tx" x="160" y="171">40</text>
<path class="dm" d="M264 82H306M264 142H306M300 82V142M295 87L305 77M295 147L305 137"/><text class="tx" x="291" y="112" transform="rotate(-90 291 112)">⌀12</text>
<text class="tx" x="104" y="70">М10</text>"""),
    "cord": drawing("Чертёж уплотнительного жгута диаметром 40 мм", """
<path class="ln fill" d="M92 70L268 38A22 44 -10 0 1 284 124L108 158Z"/>
<ellipse class="ln face" cx="100" cy="114" rx="34" ry="45" transform="rotate(-10 100 114)"/>
<g class="cell"><circle cx="92" cy="92" r="5"/><circle cx="108" cy="88" r="3.5"/><circle cx="116" cy="102" r="5"/><circle cx="100" cy="106" r="4"/><circle cx="84" cy="110" r="4.5"/><circle cx="92" cy="124" r="5.5"/><circle cx="110" cy="120" r="4.5"/><circle cx="122" cy="118" r="3"/><circle cx="104" cy="136" r="4.5"/><circle cx="118" cy="132" r="3.5"/><circle cx="88" cy="140" r="3"/><circle cx="96" cy="78" r="3"/></g>
<path class="dm" d="M90 70H34M108 159H34M42 70V159M37 75L47 65M37 164L47 154"/><text class="tx" x="30" y="118" transform="rotate(-90 30 114)">⌀40</text>"""),
    "canvas": drawing("Чертёж рулона брезентовой ткани шириной 1,5 метра", """
<defs><pattern id="wv" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 2H5M3 6H8M2 0V1M2 3V8M6 0V5M6 7V8" stroke="#6d7175" stroke-width="1" fill="none"/></pattern></defs>
<path class="ln fill" d="M62 84V176L74 184L98 178L122 185L150 178L176 185L204 178L230 185L258 177V84Z"/>
<path d="M62 84V176L74 184L98 178L122 185L150 178L176 185L204 178L230 185L258 177V84Z" fill="url(#wv)"/>
<path class="ln face" d="M62 48H258A12 22 0 0 1 258 92H62Z"/>
<ellipse class="ln fill" cx="62" cy="70" rx="12" ry="22"/><ellipse class="ln" cx="62" cy="70" rx="7.5" ry="14"/><ellipse class="ln" cx="62" cy="70" rx="3.5" ry="6.5"/>
<path class="dm" d="M62 192V214M258 185V214M62 208H258M57 213L67 203M253 213L263 203"/><text class="tx" x="160" y="202">1,5 м</text>"""),
    "s488": drawing("Схема: ремонтный состав заполняет скол бетона до арматуры", """
<path class="ln fill" d="M70 20H214V72L176 88L166 120L178 156L214 170V220H70Z"/>
<g class="agg"><path d="M86 40l8-5 7 6-5 8-9-2zM112 62l9-4 5 8-8 6-7-4zM92 92l7-6 9 4-3 9-10 1zM128 34l8-3 5 6-6 7-8-3zM132 100l9-4 6 7-7 7-8-3zM88 130l9-3 5 8-8 6-7-5zM122 138l8-5 8 6-5 8-9-2zM94 176l8-6 8 5-4 9-10 0zM140 172l8-4 6 7-7 7-8-4zM158 44l8-5 7 6-5 8-9-2zM184 34l7-4 6 6-5 6-7-2zM118 198l8-4 6 6-6 7-8-3zM176 194l8-5 7 6-5 7-9-2zM150 196l6-3 4 5-4 5-6-2z"/></g>
<path class="new" d="M214 72L176 88L166 120L178 156L214 170Z"/>
<circle class="bar" cx="192" cy="98" r="8"/><circle class="bar" cx="192" cy="146" r="8"/>
<path class="dm" d="M204 121H252"/><circle cx="204" cy="121" r="2.5" class="dot"/><text class="tx l" x="256" y="127">S 488</text>"""),
    "mf928": drawing("Схема: подливка заполняет зазор под опорной плитой колонны", """
<path class="ln fill" d="M50 146H270V222H50Z"/>
<g class="agg"><path d="M66 168l8-5 7 6-5 8-9-2zM134 172l7-6 9 4-3 9-10 1zM170 200l8-3 5 6-6 7-8-3zM240 196l9-3 5 8-8 6-7-5zM62 204l7-4 6 5-4 7-8-2zM146 206l7-4 6 5-4 6-8-1zM234 164l7-4 6 5-4 6-8-1zM178 166l7-4 6 5-4 6-8-1z"/></g>
<path class="new" d="M76 126H244L254 146H66Z"/>
<path class="ln" d="M104 96V190M110 96V190M210 96V190M216 96V190"/>
<path class="ln face" d="M84 112H236V126H84Z"/>
<path class="ln fill" d="M132 20H188V28H165V104H188V112H132V104H155V28H132Z"/>
<path class="ln face" d="M98 102H116V112H98ZM204 102H222V112H204Z"/>
<path class="dm" d="M240 136H270"/><circle cx="240" cy="136" r="2.5" class="dot"/><text class="tx l" x="274" y="142">928</text>"""),
}

# ---------- товары: id, название, характеристика, цена, единица, шаг, картинка, alt ----------
GROUPS = [
    ("frames", "Каркасы и узлы", [
        ("kr1", "Каркас арматурный КР-1", "1200 × 110 мм, арматура А1 ⌀8 мм", 1610, "шт", 1, "kr1-close.jpg", "Каркас КР-1, сварные перемычки крупным планом"),
        ("coupler", "Соединительный узел поворотный", "Диаметр трубы уточним при заказе", 4000, "шт", 1, "clamp.jpg", "Поворотный хомут на стальных трубах"),
    ]),
    ("fasteners", "Крепёж", [
        ("nails", "Гвозди 3,0 × 70 мм", "Коробка 20 кг", 610, "кг", 20, "nails.jpg", "Строительные гвозди"),
        ("rod", "Шпилька резьбовая М10", "Длина 1000 мм", 370, "шт", 1, "rod.jpg", "Резьбовые шпильки"),
        ("anchor", "Анкер забивной М10", "Цанга, отверстие 12 мм, длина 40 мм", 43, "шт", 1, "draw:anchor", ""),
        ("nut", "Гайка М10", "Под шпильку М10", 10, "шт", 1, "nut.jpg", "Шестигранные гайки"),
        ("washer", "Шайба М10", "Под шпильку М10", 6, "шт", 1, "washer.jpg", "Плоские оцинкованные шайбы"),
        ("umbrella", "Дюбель-зонт 100 мм", "Крепит утеплитель к основанию", 68, "шт", 1, "umbrella.jpg", "Тарельчатые дюбели для теплоизоляции"),
        ("pdt", "Дюбель пороховой", "Под монтажный пистолет", 35, "шт", 1, "pdt.jpg", "Дюбель-гвозди для монтажного пистолета"),
        ("tape", "Лента монтажная 40 × 2 мм", "Рулон 10 м", 6450, "рулон", 1, "tape.jpg", "Перфорированная стальная лента"),
    ]),
    ("mixes", "Смеси и герметики", [
        ("s488", "SikaEmaco S 488 V2, 25 кг", "Ремонт бетона. Прежнее название: MasterEmaco S 488", 9000, "мешок", 1, "draw:s488", ""),
        ("mf928", "MasterFlow 928", "Безусадочная подливка под оборудование и колонны", 9800, "мешок", 1, "draw:mf928", ""),
        ("sealant", "Герметик KLEYKOFLEX, 600 мл", "Полиуретановый гибридный, однокомпонентный, серый RAL 7001", 3950, "шт", 1, "sealant.jpg", "Серый герметик, выдавленный из тубы"),
        ("cord", "Стенофлекс 400, жгут ⌀40 мм", "Уплотнительный жгут", 180, "м", 1, "draw:cord", ""),
    ]),
    ("rolls", "Сетка, ткань, соль", [
        ("mesh", "Сетка базальтовая", "Рулон 4 × 100 м", 428, "м²", 400, "mesh.jpg", "Ячейки сетки"),
        ("canvas", "Ткань брезентовая 350 г", "Ширина 1,5 м", 1650, "пог. м", 1, "draw:canvas", ""),
        ("salt", "Соль техническая", "Самосадочная, сыпучая, мешок 50 кг", 150, "кг", 50, "salt.jpg", "Кристаллы соли"),
    ]),
    ("tools", "Инструмент", [
        ("hammer500", "Молоток 500 г", "Фиберглассовая рукоятка", 3300, "шт", 1, "hammer500.jpg", "Молоток"),
        ("hammer800", "Молоток 800 г", "Фиберглассовая рукоятка", 4200, "шт", 1, "hammer800.jpg", "Молоток"),
        ("sledge", "Кувалда 3000 г", "Фиберглассовая рукоятка", 13000, "шт", 1, "sledge.jpg", "Кувалда у стены"),
        ("mallet", "Киянка 680 г", "Чёрная резина, фиберглассовая рукоятка", 3520, "шт", 1, "mallet.jpg", "Резиновые киянки"),
        ("sockets", "Набор ключей, 94 предмета", "В чемоданчике", 37000, "набор", 1, "sockets.jpg", "Набор торцевых головок с трещоткой"),
        ("screwdrivers", "Набор отвёрток", "6 штук", 2700, "набор", 1, "screwdrivers.jpg", "Отвёртки"),
    ]),
]

# что на фото, автор, лицензия, ссылка на оригинал
PD = "общественное достояние"
CREDITS = [
    ("Гвозди", "Tool Dude8mm", "CC BY 2.0", COMMONS + "Nails_Flat_Head_Steel_Industry_4607200_Edited_2020_(49931938461).jpg"),
    ("Шпилька", "Taylor 49", "CC BY-SA 4.0", COMMONS + "Threaded_rods_of_different_sizes.png"),
    ("Гайка", SRC["NUTBY"], "CC0", SRC["NUT"]),
    ("Шайба", "R. Henrik Nilsson", "CC BY 4.0", COMMONS + "1970s_box_of_zinc_plated_steel_washers_manufactured_by_Bulten_Kanthal_AB_Sweden.jpg"),
    ("Дюбель-зонт", "sarang", PD, COMMONS + "Dämmstoffdübel.jpg"),
    ("Дюбель пороховой", "Dustinmck", "CC BY-SA 4.0", COMMONS + "Fastener_Example_1.jpg"),
    ("Лента монтажная", "StromBer", "CC BY-SA 3.0", COMMONS + "AnkerNagel&Lochband.JPG"),
    ("Узел поворотный", "Warburg", "CC BY-SA 3.0", COMMONS + "Coupler_3.jpg"),
    ("Герметик", "Achim Hering", "CC BY 3.0", COMMONS + "Caulking.jpg"),
    ("Сетка", "Tomasz Beszczyński", PD, COMMONS + "Geosiatka.Polyfelt.GX.80-30.jpg"),
    ("Соль", "Prosthetic Head", "CC BY-SA 4.0", COMMONS + "Salt_Crystals_macro.jpg"),
    ("Молоток 500 г", "Evan-Amos", PD, COMMONS + "Claw-hammer.jpg"),
    ("Молоток 800 г", "Shakespeare", "CC BY-SA 3.0", COMMONS + "Claw_hammer-1.jpg"),
    ("Кувалда", "Rhetos", "CC0", COMMONS + "Vorschlaghammer_(Ziegelsteinmauer).jpg"),
    ("Киянка", "MartinMerinsky", "CC BY-SA 4.0", COMMONS + "Rubber_mallets.jpg"),
    ("Набор ключей", "Abduldedysubhansyah", "CC BY-SA 4.0", COMMONS + "TOOLKIT.jpg"),
    ("Отвёртки", SRC["SCREWBY"], "CC BY-SA 2.0", SRC["SCREW"]),
]


def money(n):
    return f"{n:,}".replace(",", "\u00a0")


def control(pid, name):
    n = escape(name)
    return (f'<div class="qty" data-control="{pid}">'
            f'<button class="add" type="button" data-add="{pid}" aria-label="В заявку: {n}">В заявку</button>'
            f'<div class="step" hidden><button type="button" data-dec="{pid}" aria-label="Уменьшить количество: {n}">−</button>'
            f'<input type="number" inputmode="numeric" min="0" data-input="{pid}" aria-label="Количество: {n}">'
            f'<button type="button" data-inc="{pid}" aria-label="Увеличить количество: {n}">+</button></div></div>')


def price_tag(price, unit):
    return f'<p class="price"><b>{money(price)}\u00a0₸</b><span>за\u00a0{unit}</span></p>'


def card(p):
    pid, name, spec, price, unit, step, img, alt = p
    pic = DRAW[img[5:]] if img.startswith("draw:") else (
        f'<img src="img/{img}" alt="{escape(alt)}" width="720" height="540" loading="lazy">')
    return (f'<li class="item" data-id="{pid}" data-name="{escape(name)}" data-price="{price}" data-unit="{unit}" data-step="{step}">'
            f'<div class="pic">{pic}</div><div class="info"><h4>{escape(name)}</h4><p>{escape(spec)}</p></div>'
            f'<div class="buy">{price_tag(price, unit)}{control(pid, name)}</div></li>')


nav = "".join(f'<li><a href="#{g}">{t}<span>{len(i)}</span></a></li>' for g, t, i in GROUPS)
groups = "\n".join(
    f'<section class="group" id="{g}" aria-labelledby="{g}-t"><h3 id="{g}-t">{t}</h3><ul class="items">'
    + "\n".join(map(card, i)) + "</ul></section>" for g, t, i in GROUPS)
credits = "".join(
    f'<li>{escape(n)}: <a href="{escape(u)}" target="_blank" rel="noopener">{escape(a)}</a>, {escape(l)}</li>'
    for n, a, l, u in CREDITS)
kr1 = GROUPS[0][2][0]

HTML = f"""<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Qadam Engineering: каркасы КР-1, крепёж и материалы в Астане</title>
<meta name="description" content="Арматурные каркасы КР-1 собственного производства, крепёж, ремонтные смеси, герметики, сетка и инструмент. Цены в тенге, заявка онлайн.">
<meta name="theme-color" content="#ffffff">
<meta property="og:title" content="Qadam Engineering: каркасы КР-1 и материалы">
<meta property="og:description" content="Каталог с ценами. Соберите заявку и отправьте нам.">
<link rel="icon" href="img/icon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:opsz,wght@14..32,400;14..32,700&display=swap">
<link rel="stylesheet" href="styles.css">
</head>
<body>
<a class="skip" href="#catalog">Перейти к каталогу</a>
<header class="top">
  <a class="logo" href="#main"><img src="img/logo.svg" width="929" height="254" alt="Qadam Engineering"></a>
  <nav aria-label="Основное меню"><a href="#catalog">Каталог</a><a href="#about">О компании</a></nav>
  <button class="cart" type="button" data-open>Заявка <span data-count>0</span></button>
</header>

<main id="main">
<section class="hero">
  <div class="lead">
    <h1>Каркасы КР-1 и материалы для стройки</h1>
    <p>Делаем сварные арматурные каркасы в Казахстане. Вместе с ними поставляем крепёж, ремонтные смеси, герметики, сетку и инструмент.</p>
    <a class="go" href="#catalog">Открыть каталог</a>
  </div>
  <figure class="shot">
    <div class="w" aria-hidden="true"><span>110</span></div>
    <div class="h" aria-hidden="true"><span>1200</span></div>
    <img src="img/kr1.jpg" width="825" height="1500" alt="Сварной арматурный каркас КР-1 у стены из профлиста" fetchpriority="high">
  </figure>
  <div class="kr">
    <div class="krhead"><h2>{escape(kr1[1])}</h2>{price_tag(kr1[3], kr1[4])}</div>
    <dl>
      <div><dt>Размер</dt><dd>1200 × 110 мм</dd></div>
      <div><dt>Арматура</dt><dd>А1, ⌀8 мм</dd></div>
      <div><dt>Тип</dt><dd>плоский, сварной</dd></div>
      <div><dt>NTIN</dt><dd><a href="{NKT}" target="_blank" rel="noopener">0200453177674</a></dd></div>
    </dl>
    {control(kr1[0], kr1[1])}
  </div>
</section>

<section class="catalog" id="catalog" aria-labelledby="cat-t">
  <div class="cathead">
    <h2 id="cat-t">Каталог</h2>
    <label class="find"><span class="vh">Поиск по каталогу</span><input type="search" placeholder="Найти: шпилька, герметик, S 488" data-search autocomplete="off"></label>
  </div>
  <div class="cols">
    <nav class="rail" aria-label="Разделы каталога"><ul>{nav}</ul></nav>
    <div>
{groups}
      <p class="none" data-none hidden>Ничего не нашлось. Проверьте написание или посмотрите разделы.</p>
      <p class="note">Цены указаны в тенге. Наличие и итоговую сумму подтверждаем в счёте на оплату. Цветные фото наши, чёрно-белые показывают тип товара: вид и бренд могут отличаться.</p>
    </div>
  </div>
</section>

<section class="about" id="about" aria-labelledby="ab-t">
  <div class="story">
    <h2 id="ab-t">О компании</h2>
    <p class="first">Qadam Engineering производит лёгкие металлические конструкции в Астане.</p>
    <p>«Қадам» по-казахски означает «шаг». В каркасе шаг задаёт расстояние между рамами. В работе с заказчиком важен каждый переход от чертежа к готовой детали.</p>
    <p>Наш каркас КР-1 внесён в Национальный каталог товаров Казахстана. Характеристики и производителя можно проверить по номеру NTIN.</p>
    <p>Инженеру показываем узел и размеры. Снабженцу даём спецификацию и условия. Монтажнику помогаем найти нужную деталь по марке на бирке.</p>
  </div>
  <dl class="req">
    <div><dt>Название</dt><dd>ТОО «Qadam Engineering»</dd></div>
    <div><dt>БИН</dt><dd>260840002334</dd></div>
    <div><dt>Город</dt><dd>Астана</dd></div>
    <div><dt>Деятельность</dt><dd>Производство лёгких металлических конструкций</dd></div>
    <div><dt>КР-1 в нацкаталоге</dt><dd><a href="{NKT}" target="_blank" rel="noopener">Карточка товара</a></dd></div>
    <div data-contact="phone" hidden><dt>Телефон</dt><dd></dd></div>
    <div data-contact="whatsapp" hidden><dt>WhatsApp</dt><dd></dd></div>
    <div data-contact="email" hidden><dt>Почта</dt><dd></dd></div>
  </dl>
</section>
</main>

<footer>
  <img class="flogo" src="img/logo-dark.svg" width="929" height="254" alt="Qadam Engineering">
  <div class="desc">
    <p>Производство лёгких металлических конструкций</p>
    <p lang="kk">Жеңіл металл конструкцияларын өндіру</p>
    <p class="legal">© 2026 ТОО «Qadam Engineering»</p>
    <details><summary>Авторы фотографий</summary>
      <p>Снимки обрезаны и переведены в чёрно-белые. Обработанные версии фото с лицензией CC BY-SA доступны на тех же условиях.</p>
      <ul>{credits}</ul>
    </details>
  </div>
  <div class="cut" aria-hidden="true"></div>
</footer>

<dialog class="order" aria-labelledby="or-t">
  <div class="ohead"><h2 id="or-t">Заявка</h2><button type="button" data-close>Закрыть</button></div>
  <p data-empty>Пока пусто. Добавьте позиции из каталога, и здесь появится список с суммой.</p>
  <div data-full hidden>
    <ul class="lines" data-lines></ul>
    <p class="total"><span>Итого</span><b data-total></b></p>
    <label>Компания или имя<input type="text" data-f="who" autocomplete="organization"></label>
    <label>Телефон<input type="tel" data-f="tel" autocomplete="tel"></label>
    <label>Комментарий<textarea rows="2" data-f="note" placeholder="Адрес объекта, сроки"></textarea></label>
    <div class="send">
      <a class="go" data-wa target="_blank" rel="noopener" hidden>Отправить в WhatsApp</a>
      <a class="alt" data-mail hidden>Отправить на почту</a>
      <button type="button" data-copy>Скопировать заявку</button>
    </div>
    <p class="hint" data-hint>Скопируйте заявку и отправьте её вашему менеджеру.</p>
    <button class="clear" type="button" data-clear>Очистить заявку</button>
  </div>
</dialog>
<p class="vh" role="status" data-live></p>
<script src="config.js"></script>
<script src="app.js"></script>
</body>
</html>
"""


def typo(m):
    """Не отрывает предлоги от слов и числа от единиц при переносе строк."""
    t = re.sub(r"(?<![\w-])(и|в|с|к|о|на|по|от|до|для|под|из) ", "\\1\u00a0", m.group(0), flags=re.I)
    return re.sub(r"(\d) (мм|мл|кг|г|м|шт|штук|предмет\w*)\b", "\\1\u00a0\\2", t)


if __name__ == "__main__":
    HTML = re.sub(r">[^<>]+<", typo, HTML)
    OUT.write_text(HTML)
    catalog = [{"name": g, "items": [{"id": i, "name": n, "info": d, "price": p, "unit": u, "step": st}
                                     for i, n, d, p, u, st, *_ in goods]} for _, g, goods in GROUPS]
    (ROOT / "qadam-site/panel/catalog.js").write_text(
        "// Собирается build.py, руками не править.\nwindow.CATALOG = " + json.dumps(catalog, ensure_ascii=False, indent=1) + ";\n")
    print("готово:", OUT.name, len(HTML), "знаков,", sum(len(i) for _, _, i in GROUPS), "позиций")
