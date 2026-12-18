# Лабораторна робота №19

**Тема:** Використання готових рішень — підключення сторонніх UI-бібліотек та плагінів через CDN (слайдери, іконки, анімації, сповіщення без складної збірки).

---

## Основні реалізовані фрагменти коду

### 1. Підключення CDN-ресурсів із фіксованими версіями та SRI (`index.html`)

Стилі сторонніх бібліотек підключено у `<head>` **до** власного `assets/css/style.css`, а JS-файли бібліотек — у кінці `<body>` перед локальним модулем `assets/js/main.js`:

```html
<!-- У <head> перед assets/css/style.css -->
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swiper@11.1.14/swiper-bundle.min.css"
      integrity="sha384-IFb872aCXZQb6BKRUHmGn0YHKnFl4ylZjkgVRRyMTEQ5bjo/H6xFUiLJm6opOO66" crossorigin="anonymous">
<link rel="stylesheet" href="https://unpkg.com/aos@2.3.4/dist/aos.css"
      integrity="sha384-/rJKQnzOkEo+daG0jMjU1IwwY9unxt1NBw3Ef2fmOJ3PW/TfAg2KXVoWwMZQZtw9" crossorigin="anonymous">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/toastify-js@1.12.0/src/toastify.min.css"
      integrity="sha384-GSJP6bR4yv1SbLGhL+ntxb4LDi6RC5j8eM8OAh5lwPYdvj9cflIWJiFZdAFr2gyP" crossorigin="anonymous">

<!-- У кінці <body> перед ./assets/js/main.js -->
<script src="https://cdn.jsdelivr.net/npm/swiper@11.1.14/swiper-bundle.min.js"
        integrity="sha384-JiF4eFN9V3I2Fry7TzFM3XKdq0P3abiVxpOeHjGz4cwvas+uNg6pFWVmuD6MKXqG" crossorigin="anonymous"></script>
<script src="https://unpkg.com/aos@2.3.4/dist/aos.js"
        integrity="sha384-n1AULnKdMJlK1oQCLNDL9qZsDgXtH6jRYFCpBtWFc+a9Yve0KSoMn575rk755NJZ" crossorigin="anonymous"></script>
<script src="https://cdn.jsdelivr.net/npm/toastify-js@1.12.0/src/toastify.min.js"
        integrity="sha384-HV48j9xMNfX80v1dhiML90VeD4a38xrehnBK+dNSSe8P4fija/zP36u52q7TpB6O" crossorigin="anonymous"></script>
<script src="https://unpkg.com/lucide@0.460.0/dist/umd/lucide.min.js"
        integrity="sha384-ieG+IKD0d/ZPXyCBTMVAbqsQdns8QGJR/e26WMw7M4fkaI/rHcS/YIoi+ah9WGge" crossorigin="anonymous"></script>
```

### 2. Ініціалізація промо-слайдера — `initPromoSlider()` (`assets/js/uiPlugins.js`)

Перевіряє наявність `window.Swiper` та контейнера `#promoSwiper` (graceful degradation) і налаштовує циклічний автослайдер із брейкпоінтами `1 → 2 → 3` слайди:

```javascript
export function initPromoSlider() {
  const sliderEl = document.getElementById("promoSwiper");
  if (!sliderEl || typeof window.Swiper === "undefined") {
    console.warn("ЛР №19: Swiper не завантажено або елемент #promoSwiper відсутній.");
    return null;
  }

  return new window.Swiper("#promoSwiper", {
    slidesPerView: 1,
    spaceBetween: 16,
    loop: true,
    autoplay: { delay: 4000, disableOnInteraction: false, pauseOnMouseEnter: true },
    pagination: { el: ".swiper-pagination", clickable: true },
    navigation: { nextEl: ".swiper-button-next", prevEl: ".swiper-button-prev" },
    breakpoints: {
      640: { slidesPerView: 2, spaceBetween: 20 },
      1024: { slidesPerView: 3, spaceBetween: 24 },
    },
  });
}
```

### 3. Оновлення SVG-іконок — `refreshIcons()` (`assets/js/uiPlugins.js`)

Безпечно перетворює теги `<i data-lucide="...">` на SVG-іконки при старті та після кожного динамічного перемальовування карток, кошика чи теми:

```javascript
export function refreshIcons() {
  if (
    typeof window !== "undefined" &&
    typeof window.lucide !== "undefined" &&
    typeof window.lucide.createIcons === "function"
  ) {
    window.lucide.createIcons();
  }
}
```

### 4. Неблокуючі toast-сповіщення — `showToast()` (`assets/js/uiPlugins.js`)

Замінює системні `alert()` стилізованими сповіщеннями `Toastify` з резервним виведенням у консоль у разі недоступності CDN:

```javascript
export function showToast(message, type = "info") {
  if (typeof window === "undefined" || typeof window.Toastify !== "function") {
    console.log(`[Toast ${type}]:`, message);
    return;
  }

  const backgroundByType = {
    success: "linear-gradient(135deg, #16a34a, #15803d)",
    error: "linear-gradient(135deg, #dc2626, #b91c1c)",
    info: "linear-gradient(135deg, #2563eb, #1d4ed8)",
  };

  window.Toastify({
    text: message,
    duration: 3200,
    close: true,
    gravity: "top",
    position: "right",
    stopOnFocus: true,
    style: { background: backgroundByType[type] || backgroundByType.info, borderRadius: "8px" },
  }).showToast();
}
```

---

## Додаткові завдання

Виконано всі 4 додаткові завдання:

1. **Subresource Integrity (SRI) та `crossorigin="anonymous"`** — для всіх 7 CDN-посилань зафіксовано точні версії (`swiper@11.1.14`, `aos@2.3.4`, `toastify-js@1.12.0`, `lucide@0.460.0`) і додано обчислені SHA-384 хеші `integrity="sha384-..."`.
2. **Інтерактивні кнопки у слайдері `Swiper`** — кожен промо-слайд має кнопку `.promo-action-btn` із `data-product-id`, прив’язану через делегування подій до реальних товарів `globalStoreProducts` і функції `addToCart()`.
3. **Підтримка `prefers-reduced-motion: reduce` в `AOS`** — у `initScrollAnimations()` передано `disable: () => window.matchMedia('(prefers-reduced-motion: reduce)').matches`, що вимикає анімації, якщо користувач зменшив рух у налаштуваннях ОС.
4. **Кнопка «Копіювати JSON DTO» із `showToast()`** — натискання `#copyDtoBtn` копіює DTO у буфер обміну та викликає `showToast('DTO скопійовано в буфер обміну', 'info')`.

---

## Відповіді на контрольні запитання

1. **Що таке CDN і які переваги та ризики підключення бібліотек через CDN?**
   CDN (Content Delivery Network) — це географічно розподілена мережа серверів для швидкої доставки статичних файлів із найближчого до користувача вузла.
   *Переваги:* швидкий старт без збірки, зменшення навантаження на власний хостинг, висока швидкість віддачі, кешування.
   *Ризики:* залежність від доступності зовнішнього сервісу (offline/збої/блокування), потенційна підміна файлів без SRI, питання приватності (передача IP-адреси сторонньому CDN).

2. **Чому потрібно фіксувати версію (`@11.1.14`, `@2.3.4`), а не використовувати `@latest`?**
   Тег `@latest` у будь-який момент може підтягнути нову мажорну версію з несумісними змінами API або стилів (breaking changes), що несподівано зламає сайт без жодних змін у вашому коді; крім того, з `@latest` неможливо використовувати SRI-хеш.

3. **Для чого потрібні `integrity` (SRI) та `crossorigin="anonymous"`?**
   Атрибут `integrity` містить криптографічний хеш файлу (наприклад, SHA-384). Браузер перевіряє завантажений із CDN ресурс і блокує його виконання, якщо вміст було змінено або скомпрометовано. Атрибут `crossorigin="anonymous"` вмикає CORS-запит без передачі cookies, що необхідно браузеру для перевірки SRI-хешу ресурсу з іншого домену.

4. **Чому CSS бібліотек підключають перед `style.css`, а JS бібліотек — перед `uiPlugins.js` і `main.js`?**
   У CSS діє каскад: підключення `style.css` останнім дозволяє нашим правилам і CSS-змінним перевизначати стандартні стилі плагінів. У JS скрипти бібліотек мають завантажитися й створити глобальні об’єкти (`Swiper`, `AOS`, `Toastify`, `lucide`) до моменту, коли їх почнуть викликати `uiPlugins.js` та `main.js`.

5. **Чому після оновлення DOM через `innerHTML` треба викликати `lucide.createIcons()` та `AOS.refresh()`?**
   `innerHTML` створює нові DOM-вузли вже після початкової ініціалізації сторінки. `lucide.createIcons()` сканує нові елементи `<i data-lucide="...">` і замінює їх на `<svg>`, а `AOS.refresh()` перераховує координати нових карток із `data-aos`, щоб анімації появи спрацювали коректно.

6. **Навіщо перевіряти `typeof window.Swiper !== 'undefined'` (graceful degradation)?**
   Якщо CDN заблокований, недоступний або зник інтернет, без перевірки виникне неперехоплений `ReferenceError`, який зупинить виконання всього скрипта. Із перевіркою плагін просто пропускається, а основні функції магазину (каталог, кошик, форма замовлення) продовжують працювати.

7. **Коли доцільний CDN, а коли краще `npm` і збирач модулів?**
   CDN ідеальний для прототипів, лендінгів, навчальних проєктів та невеликих сайтів без складної інфраструктури. `npm` + збирач (Vite, Webpack) краще обирати для великих продакшн-додатків, де потрібні tree-shaking (видалення невикористаного коду), офлайн-робота, суворий контроль залежностей, TypeScript та оптимізований бандл.
