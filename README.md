<p align="center">
  <img src="./extension/icons/icon.svg" width="112" alt="The Amazing Digital University">
</p>

<h1 align="center">The Amazing Digital University</h1>

<p align="center">
  Неофіційне браузерне розширення для <code>cabinet.ztu.edu.ua</code> від Шевчука Едуарда Леонідовича (<a href="https://t.me/mallar2d">@mallar2d</a>).
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/ihbnhmoalemjfgajlgccfanngakempip"><img src="./assets/buttons/chrome.png" width="300" alt="Встановити з Chrome Web Store"></a>
  &nbsp;
  <a href="https://addons.mozilla.org/uk/firefox/addon/the-amazing-digital-university/"><img src="./assets/buttons/firefox.png" width="300" alt="Встановити з Firefox Add-ons"></a>
</p>

<p align="center">
  <sub>Chrome, Edge, Brave, Opera, Vivaldi, Arc, Helium · Firefox, Zen, Floorp, LibreWolf, Waterfox</sub><br>
  <sub>Сторінка стору не відкривається? Значить, нова версія ще на перевірці. Поки що встановіть файл з <a href="https://github.com/mallardask-ops/The-Amazing-Digital-University/releases/latest">Releases</a> за інструкцією нижче.</sub>
</p>

> **Поки качаєте плагін, гляньте гру мого друга в Steam: [Red Booth](https://store.steampowered.com/app/4463580/Red_Booth/?l=ukrainian)**
> Ховаючись від дощу, ви опиняєтеся у старій телефонній будці. Раптом двері зачинилися. Задзвонив телефон.
>
> **А це моя гра: [COREBOUND: EverGreen](https://mallar2d.github.io/cb-pages/)**
> Нелінійна пригодницька гра-головоломка, де ми віддалено керуємо роботом. Відкритий світ і логічні задачі, для Windows та Linux.
>
> [<img src="https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/4463580/251b4dad194d4ed6dd233704adac2e9c7bef3db9/header.jpg" width="320" alt="Red Booth у Steam">](https://store.steampowered.com/app/4463580/Red_Booth/?l=ukrainian) [<img src="./assets/evergreen-corebound-header.jpg" width="320" alt="COREBOUND: EverGreen">](https://mallar2d.github.io/cb-pages/)

Це розширення приводить усі сторінки кабінету здобувача до одного охайного вигляду на базі офіційного брендбуку Житомирської політехніки (`media.ztu.edu.ua`). Воно змінює тільки візуал і зручність інтерфейсу, не ламаючи логіку сайту, форми, КЕП чи Дія.Підпис.

> **Приватність:** плагін не краде, не збирає і не відправляє жодних даних. Увесь код відкритий у цьому репозиторії і працює локально у вашому браузері. Зберігаються лише налаштування теми та щільності інтерфейсу. Шрифт Montserrat віддається з самого розширення, без запитів до Google Fonts. Єдина нова видима для сайту річ: файли шрифту відкриті для доменів кабінету (`web_accessible_resources`), щоб сторінка могла їх завантажити.

Деякі речі на боці сайту неможливо прибрати з браузера, тому вони залишаються такими, які вони є.

## Що змінює

- **Єдиний стиль Житомирської політехніки:** офіційна палітра, шрифт Montserrat, нормальна типографіка та читабельні таблиці.
- **Світла та темна теми:** перемикач у верхній панелі та в попапі розширення, без білих спалахів і нечитабельного тексту. Нова тема плавно розкривається від кнопки.
- **Охайна навігація:** закріплена дворівнева шапка з розділами «Розклад», «Сесія», «Оплата» та меню «Інше», профіль відкривається з картки акаунта, перемикач групи лишається доступним на будь-якому екрані, швидкий пошук `Ctrl+K` на десктопі та компактні іконки з прокручуваними вкладками на телефоні.
- **Старт з розкладу:** перший захід у кабінет у вкладці (з головної, після входу або з нової вкладки) відкриває розклад занять замість сесії. Посилання й закладки на конкретні сторінки відкриваються як є.
- **Швидкі переходи:** сторінка, на посилання якої ви навели курсор, починає завантажуватися заздалегідь. У Chrome, Edge та інших Chromium-браузерах вона відкривається майже миттєво і працює так само, як після звичайного переходу. В інших браузерах вміст простих сторінок підміняється без перезавантаження, а складні (розклад, індивідуальний план, підписання КЕП) завжди відкриваються звичайним способом. Запити йдуть лише на сам кабінет, вихід і дії зі зміною даних ніколи не завантажуються наперед.
- **Розклад:** без обрізання тижня, без перекриття бейджів, автоперехід у список на вузьких екранах, компактний вибір днів тижня на телефоні та чисті нотатки без дублювання сирих URL.
- **Сесія та вибіркові:** картки оцінок без кольорових капсул: тип і дата одним рядком угорі картки, бал з буквою ECTS замість кільця, статус погодження внизу з кнопкою скасування, інші викладачі дисципліни під стрілкою біля головного імені, однакова висота карток у ряду. Згортаний опис алгоритму вибіркових і читабельна темна тема.
- **Решта сторінок:** вирівняні форми, файлові поля, оплата, ознайомлення, індивідуальний план, вхід та зміна паролю.

## Як встановити

Найпростіше встановити з [Chrome Web Store](https://chromewebstore.google.com/detail/ihbnhmoalemjfgajlgccfanngakempip) або [Firefox Add-ons](https://addons.mozilla.org/uk/firefox/addon/the-amazing-digital-university/) (кнопки на початку сторінки): в один клік і з автоматичними оновленнями. Нижче способи без стору: усі файли лежать у розділі **[Releases](https://github.com/mallardask-ops/The-Amazing-Digital-University/releases/latest)**.

### Chrome / Helium / Brave / Edge / Opera / Vivaldi / Arc без стору

1. Завантажте `ztu-cabinet-chromium-v*.zip` з останнього релізу та розпакуйте в будь-яку папку.
2. Відкрийте `chrome://extensions/` (у Edge: `edge://extensions/`, в Opera: `opera://extensions/`).
3. Увімкніть **Режим розробника** (Developer mode).
4. Натисніть **Завантажити розпаковане** (Load unpacked) та оберіть розпаковану папку.
5. Відкрийте `https://cabinet.ztu.edu.ua/`.

### Firefox / Zen / Floorp / LibreWolf / Waterfox

Встановлюйте з **[Firefox Add-ons](https://addons.mozilla.org/uk/firefox/addon/the-amazing-digital-university/)**: версія там перевірена й підписана Mozilla і оновлюється автоматично. Якщо у вас стоїть старий `.xpi` з GitHub, він сам перейде на версію з AMO під час наступної перевірки оновлень.

### Safari (macOS / iOS) або Tampermonkey / Violentmonkey

1. Встановіть **Userscripts** / **Stay** (для Safari на Mac та iPhone) або **Violentmonkey** / **Tampermonkey** (для будь-якого браузера).
2. Додайте файл `ztu-cabinet-v*.user.js` з останнього релізу.
3. Оновіть вкладку `https://cabinet.ztu.edu.ua/`.

## Про підпис, оновлення і перевірку файлів

- **Версії зі сторів** (Chrome Web Store, Firefox Add-ons) оновлює сам стор і нікуди більше не звертаються.
- **Автоперевірка оновлень у версіях з GitHub:** раз на 6 годин розширення перевіряє номер останнього релізу на GitHub (без передачі жодних даних) і показує сповіщення у верхній панелі та в попапі, якщо вийшла нова версія.
- **Firefox:** розповсюджується через Mozilla Add-ons (AMO). Старі `.xpi` з GitHub через [`updates.json`](updates.json) отримують оновлення до версії з AMO.
- **Userscript (`.user.js`):** підтримує автоматичне оновлення в Tampermonkey / Violentmonkey через `@updateURL` з останнього релізу.
- **Chrome / Chromium (`.zip` з релізу):** без стору Chrome приймає розширення лише в режимі розробника, тому зручніше ставити з Chrome Web Store.
- **Перевірка цілісності:** у кожному релізі є `SHA256SUMS.txt` для звірки хешів, а весь вихідний код лежить відкрито в папці [`extension/`](extension/).

## Збірка з вихідного коду

Потрібен лише Node.js 18+ без зовнішніх залежностей:

```bash
git clone https://github.com/mallardask-ops/The-Amazing-Digital-University.git
cd The-Amazing-Digital-University
node scripts/build-packages.mjs
```

Усі пакети та `SHA256SUMS.txt` зберуться в папку `dist/`.

## Внесок

Хочете допомогти з кодом, стилями або документацією? Прочитайте [CONTRIBUTING.md](CONTRIBUTING.md): як запустити проєкт, як оформити PR, стиль коду, чекліст перед відправкою і правила версіонування.

## Зворотний зв’язок

Якщо щось працює не так або зламалось після оновлення сайту, відкрийте [Issue](https://github.com/mallardask-ops/The-Amazing-Digital-University/issues) або напишіть у Telegram: [@mallar2d](https://t.me/mallar2d).

## Ліцензія

Код поширюється за ліцензією [MIT](LICENSE).
