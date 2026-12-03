<p align="center">
  <img src="./extension/icons/icon128.png" width="128" alt="Кабінет Політехніки">
</p>

<h1 align="center">Кабінет Політехніки</h1>

<p align="center">
  Неофіційне браузерне розширення для <code>cabinet.ztu.edu.ua</code> від Шевчука Едуарда Леонідовича (<a href="https://t.me/mallar2d">@mallar2d</a>).
</p>

> **Поки качаєте плагін, гляньте гру мого друга в Steam: [Red Booth](https://store.steampowered.com/app/4463580/Red_Booth/?l=ukrainian)**
> Ховаючись від дощу, ви опиняєтеся у старій телефонній будці. Раптом двері зачинилися. Задзвонив телефон.
>
> [<img src="https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/4463580/251b4dad194d4ed6dd233704adac2e9c7bef3db9/header.jpg" width="320" alt="Red Booth у Steam">](https://store.steampowered.com/app/4463580/Red_Booth/?l=ukrainian)

Це розширення приводить усі сторінки кабінету здобувача до одного охайного вигляду на базі офіційного брендбуку Житомирської політехніки (`media.ztu.edu.ua`). Воно змінює тільки візуал і зручність інтерфейсу, не ламаючи логіку сайту, форми, КЕП чи Дія.Підпис.

> **Приватність:** плагін не краде, не збирає і не відправляє жодних даних. Увесь код відкритий у цьому репозиторії і працює локально у вашому браузері. Зберігаються лише налаштування теми та щільності інтерфейсу.

Деякі речі на боці сайту неможливо прибрати з браузера, тому вони залишаються такими, які вони є.

## Що змінює

- **Єдиний стиль Житомирської політехніки:** офіційна палітра, шрифт Montserrat, нормальна типографіка та читабельні таблиці.
- **Світла та темна теми:** перемикач у верхній панелі та в попапі розширення, без білих спалахів і нечитабельного тексту.
- **Охайна навігація:** згруповане бокове меню, згортання у вузьку панель, швидкий пошук `Ctrl+K` на десктопі та нормальне висувне меню на телефоні.
- **Розклад:** без обрізання тижня, без перекриття бейджів, автоперехід у список на вузьких екранах, компактний вибір днів тижня на телефоні та чисті нотатки без дублювання сирих URL.
- **Сесія та вибіркові:** виправлена сітка карток, компактні кільця оцінок, зрозумілі підписи замість однолітерних скорочень, згортаний опис алгоритму вибіркових і читабельна темна тема.
- **Решта сторінок:** вирівняні форми, файлові поля, оплата, ознайомлення, індивідуальний план, вхід та зміна паролю.

## Як встановити

Усі готові файли лежать у розділі **[Releases](https://github.com/mallardask-ops/The-Amazing-Digital-University/releases/latest)**.

### Chrome / Helium / Brave / Edge / Opera / Vivaldi / Arc

1. Завантажте `ztu-cabinet-chromium-v*.zip` з останнього релізу та розпакуйте в будь-яку папку.
2. Відкрийте `chrome://extensions/` (у Edge: `edge://extensions/`, в Opera: `opera://extensions/`).
3. Увімкніть **Режим розробника** (Developer mode).
4. Натисніть **Завантажити розпаковане** (Load unpacked) та оберіть розпаковану папку.
5. Відкрийте `https://cabinet.ztu.edu.ua/`.

### Firefox / Zen / Floorp / LibreWolf / Waterfox

Файл `ztu-cabinet-firefox-v*.xpi` **офіційно підписаний Mozilla (AMO)** і ставиться у звичайний Firefox без жодних налаштувань:

1. Завантажте `ztu-cabinet-firefox-v*.xpi` з останнього релізу.
2. Перетягніть файл у вікно Firefox (або відкрийте `about:addons` -> іконка шестерні -> **Встановити додаток із файлу...**).
3. Підтвердьте встановлення та відкрийте `https://cabinet.ztu.edu.ua/`.

### Safari (macOS / iOS) або Tampermonkey / Violentmonkey

1. Встановіть **Userscripts** / **Stay** (для Safari на Mac та iPhone) або **Violentmonkey** / **Tampermonkey** (для будь-якого браузера).
2. Додайте файл `ztu-cabinet-v*.user.js` з останнього релізу.
3. Оновіть вкладку `https://cabinet.ztu.edu.ua/`.

## Про підпис і перевірку файлів

- **Firefox (`.xpi`):** офіційно підписаний через Mozilla Add-ons (AMO), ставиться напряму у звичайний Firefox. Нові релізи підписуються автоматично через [`.github/workflows/release.yml`](.github/workflows/release.yml).
- **Chrome / Chromium (`.zip`):** Chrome приймає підписані `.crx` лише з Chrome Web Store (або Microsoft Edge Add-ons для Edge), тому локальне встановлення йде через режим розробника або Userscript.
- **Перевірка цілісності:** у кожному релізі є `SHA256SUMS.txt` для звірки хешів, а весь вихідний код лежить відкрито в папці [`extension/`](extension/).

## Збірка з вихідного коду

Потрібен лише Node.js 18+ без зовнішніх залежностей:

```bash
git clone https://github.com/mallardask-ops/The-Amazing-Digital-University.git
cd The-Amazing-Digital-University
node scripts/build-packages.mjs
```

Усі пакети та `SHA256SUMS.txt` зберуться в папку `dist/`.

## Зворотний зв’язок

Якщо щось працює не так або зламалось після оновлення сайту, відкрийте [Issue](https://github.com/mallardask-ops/The-Amazing-Digital-University/issues) або напишіть у Telegram: [@mallar2d](https://t.me/mallar2d).

## Ліцензія

Код поширюється за ліцензією [MIT](LICENSE).
