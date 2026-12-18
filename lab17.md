# Лабораторна робота №17

**Тема:** Керування URL-параметрами, історією браузера та пагінація каталогу.

---

## Основні реалізовані функції

### 1. Читання та валідація параметрів з URL — `readStateFromURL()`

Функція зчитує параметри з `window.location.search` через `URLSearchParams`, обмежує довжину пошукового запиту, перевіряє сортування та `perPage` за білими списками (`ALLOWED_SORTS`, `ALLOWED_PER_PAGE`), перевіряє `page` через `Number.parseInt` + `Number.isInteger`, а ціни — через `parseValidPrice()` із перевіркою на `NaN`:

```javascript
function readStateFromURL() {
  const params = new URLSearchParams(window.location.search);

  const q = (params.get("q") || "").trim().slice(0, MAX_QUERY_LENGTH);
  const category = params.get("category") || CATALOG_DEFAULTS.category;

  const rawSort = params.get("sort");
  const sort = ALLOWED_SORTS.includes(rawSort) ? rawSort : CATALOG_DEFAULTS.sort;

  const rawPage = Number.parseInt(params.get("page"), 10);
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : CATALOG_DEFAULTS.page;

  const rawPerPage = Number.parseInt(params.get("perPage"), 10);
  const perPage = ALLOWED_PER_PAGE.includes(rawPerPage) ? rawPerPage : CATALOG_DEFAULTS.perPage;

  const minPrice = parseValidPrice(params.get("minPrice"));
  const maxPrice = parseValidPrice(params.get("maxPrice"));

  return { q, category, sort, page, perPage, minPrice, maxPrice };
}
```

### 2. Синхронізація стану з адресним рядком — `syncURL()`

Функція формує компактний URL (опускаючи дефолтні параметри) та оновлює адресний рядок без перезавантаження сторінки через `history.pushState()` (для дискретних переходів) або `history.replaceState()` (для живого пошуку та виправлення некоректного URL):

```javascript
function syncURL(mode = "push") {
  const newURL = buildCatalogURL(catalogState);

  if (newURL.href === window.location.href) return;

  const stateSnapshot = { ...catalogState };

  if (mode === "replace") {
    history.replaceState(stateSnapshot, "", newURL);
  } else {
    history.pushState(stateSnapshot, "", newURL);
  }
}
```

### 3. Пагінація каталогу — `paginateProducts()`

Обчислює загальну кількість сторінок `Math.ceil(totalItems / perPage)`, обмежує номер сторінки в межах `[1; totalPages]` і повертає потрібний зріз масиву методом `slice(startIndex, endIndex)`:

```javascript
function paginateProducts(products, page, perPage) {
  const totalItems = products.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / perPage));
  const currentPage = Math.min(Math.max(page, 1), totalPages);
  const startIndex = (currentPage - 1) * perPage;
  const endIndex = startIndex + perPage;

  return {
    items: products.slice(startIndex, endIndex),
    totalItems,
    totalPages,
    currentPage,
    startIndex,
  };
}
```

### 4. Навігація кнопками браузера «Назад / Вперед» — `popstate`

Перечитує актуальні параметри з URL, валідує категорію, оновлює значення контролів і перемальовує каталог **без** повторного виклику `pushState()`:

```javascript
window.addEventListener("popstate", (event) => {
  console.log("popstate → history.state:", event.state);

  catalogState = readStateFromURL();
  catalogState.category = validateCategory(catalogState.category);

  applyStateToControls();
  updateCatalog();
});
```

---

## Додаткові завдання

У роботі виконано всі 4 додаткові завдання:

1. **Фільтр за діапазоном ціни (`minPrice`, `maxPrice`)** — додано поля `#minPriceInput` і `#maxPriceInput`, валідацію через `Number()` із перевіркою `Number.isNaN` / `Number.isFinite` / `>= 0` (`parseValidPrice`) та debounce-синхронізацію в URL.
2. **Вибір кількості товарів на сторінці (`perPage`)** — додано список `#perPageSelect` із допустимими значеннями `[4, 6, 8, 12]` (`ALLOWED_PER_PAGE`) і збереженням у URL.
3. **Сортування за рейтингом (`rating_desc`) та відображення рейтингу** — на кожній картці товару виводиться `⭐ rate (count)` із безпечним доступом `product.rating?.rate`.
4. **Клавіатурна навігація пагінацією (`←` / `→`)** — перемикає сторінки, коли фокус не в полі введення (`INPUT`/`TEXTAREA`/`SELECT`) та модальне вікно кошика закрите.

Приклад комбінованої адреси з додатковими параметрами:
`index.html?category=electronics&sort=rating_desc&minPrice=20&maxPrice=600&perPage=4&page=2`

---

## Відповіді на контрольні запитання

1. **Чому фільтри, сортування та сторінка зберігаються в URL, а кошик і тема — у `localStorage`?**
   Стан каталогу (пошук, категорія, сортування, сторінка) є публічним станом перегляду, яким зручно ділитися через посилання й переходити по ньому кнопками «Назад / Вперед». Кошик і тема — це персональні налаштування та покупки конкретного користувача, які не повинні потрапляти в чуже посилання, але мають зберігатися між візитами.

2. **Різниця між `URLSearchParams.get()`, `set()`, `append()`, `delete()` і чому краще `URLSearchParams`?**
   - `get(key)` — повертає перше значення параметра або `null`;
   - `set(key, val)` — встановлює єдине значення (перезаписуючи попередні для цього ключа);
   - `append(key, val)` — додає ще одне значення для того самого ключа без перезапису;
   - `delete(key)` — видаляє всі входження ключа.
   `URLSearchParams` автоматично виконує правильне URL-кодування пробілів, спецсимволів, апострофів та кирилиці й виключає синтаксичні помилки з `?` та `&`.

3. **Чому зміна `window.location.search` перезавантажує сторінку, а `history.pushState()` — ні?**
   Присвоєння `window.location.search` ініціює повноцінну навігацію браузера з новим HTTP-запитом і скиданням JS-середовища. `history.pushState()` лише додає запис до стеку історії та оновлює адресний рядок в межах поточного документа без перезавантаження (SPA-підхід).

4. **Принцип вибору `pushState()` проти `replaceState()`:**
   `pushState()` використовується для дискретних кроків (зміна категорії, сортування, перехід на сторінку, скидання фільтрів), до яких користувач очікує повертатися кнопкою «Назад». `replaceState()` — для потокових змін (введення пошуку, ціни) і тихої нормалізації некоректного URL при старті, щоб не засмічувати історію десятками проміжних записів.

5. **Коли спрацьовує `popstate`, чому не при `pushState()`, і чому в ньому не можна пушити стан?**
   Подія `popstate` генерується браузером при переході по активній історії (кнопки «Назад / Вперед» або `history.back()`/`forward()`/`go()`). Виклики `pushState()`/`replaceState()` її не викликають, щоб не створювати рекурсію. Якщо всередині `popstate` викликати `pushState()`, це зламає стек «Вперед» і може створити нескінченну петлю навігації.

6. **Чому `slice()` виконується після фільтрації та сортування, а не до них?**
   Якщо спочатку нарізати перші 6 товарів, а потім фільтрувати чи сортувати, користувач бачитиме неповні або неправильно впорядковані результати лише в межах перших 6 елементів каталогу, а не всього набору даних.

7. **Як обчислюються `startIndex`, `endIndex` та `totalPages`, і що робить `slice()` при виході `endIndex` за межі?**
   `totalPages = Math.max(1, Math.ceil(totalItems / perPage))`, `startIndex = (currentPage - 1) * perPage`, `endIndex = startIndex + perPage`. Якщо `endIndex` більший за `products.length`, `Array.prototype.slice()` не кидає помилку, а безпечно повертає елементи до кінця масиву.

8. **Навіщо створювати копію `[...products]` у `sortProducts()` перед `sort()`?**
   Метод `Array.prototype.sort()` мутує (змінює на місці) масив, на якому його викликали. Копіювання через spread зберігає вихідний порядок `globalStoreProducts` незмінним (що потрібно для режиму `"default"` і чистоти функцій).

9. **Які загрози виникають без валідації URL і які прийоми захисту застосовано?**
   Без валідації можливі поломка логіки (`?page=-5`, `?page=abc`, `?sort=hack`), порожня вітрина та XSS-ін’єкції (`?q=<img src=x onerror=alert(1)>`). Захист: білі списки (`ALLOWED_SORTS`, `ALLOWED_PER_PAGE`, `validateCategory`), строгий парсинг чисел (`Number.parseInt` + `Number.isInteger`, `Number.isNaN`), обмеження довжини (`slice(0, MAX_QUERY_LENGTH)`) та виведення тексту через `textContent` замість `innerHTML`.

10. **Чому при зміні пошуку, категорії чи сортування `page` скидається на `1`?**
    Нова вибірка може містити менше сторінок (наприклад, 1 замість 4). Без скидання на `1` користувач опинився б на неіснуючій сторінці або побачив би нерелевантну середину нового списку.

11. **Як працює `debounce` і яку проблему вирішує при живому пошуку?**
    `debounce` за допомогою `clearTimeout()` і `setTimeout()` відкладає виконання функції до моменту, коли після останньої події `input` мине задана пауза (300 мс). Це позбавляє зайвих перемальовувань DOM і зайвих викликів `replaceState()` на кожну введену літеру.
