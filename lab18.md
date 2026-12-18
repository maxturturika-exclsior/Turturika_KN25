# Лабораторна робота №18

**Тема:** Поглиблена робота з об’єктами — деструктуризація, поверхневе та глибоке копіювання, організація та форматування даних для підготовки до роботи з бекендом.

---

## Основні реалізовані функції (`assets/js/orderService.js` та `assets/js/main.js`)

### 1. Рекурсивна трансформація ключів у `snake_case` — `convertKeysToSnakeCase()`

Переводить ключі клієнтського об’єкта (`camelCase`) у серверний формат `snake_case`, коректно опрацьовуючи вкладені об’єкти та масиви і не ламаючи екземпляри `Date`:

```javascript
export function toSnakeCase(str) {
  return str.replace(/([A-Z])/g, "_$1").toLowerCase();
}

export function convertKeysToSnakeCase(data) {
  if (Array.isArray(data)) {
    return data.map((item) => convertKeysToSnakeCase(item));
  }

  if (data !== null && typeof data === "object" && !(data instanceof Date)) {
    return Object.fromEntries(
      Object.entries(data).map(([key, value]) => [
        toSnakeCase(key),
        convertKeysToSnakeCase(value),
      ]),
    );
  }

  return data;
}
```

### 2. Рекурсивне глибоке заморожування — `deepFreeze()`

На відміну від стандартного `Object.freeze()`, рекурсивно заморожує всі вкладені об’єкти та масиви DTO:

```javascript
export function deepFreeze(targetObject) {
  if (targetObject === null || typeof targetObject !== "object") {
    return targetObject;
  }

  const propNames = Object.getOwnPropertyNames(targetObject);

  for (const name of propNames) {
    const value = targetObject[name];
    if (value && typeof value === "object" && !Object.isFrozen(value)) {
      deepFreeze(value);
    }
  }

  return Object.freeze(targetObject);
}
```

### 3. Побудова захищеного DTO — `OrderProcessingService.prototype.buildOrderDTO()`

Ізолює кошик через `structuredClone()`, деструктуризує поля форми з аліасами й дефолтами, санітизує дані, перевіряє метод оплати за замороженим білим списком, очищує верхньорівневі `null`-поля через `Object.entries()` + `.filter()` + `Object.fromEntries()`, конвертує ключі у `snake_case` та викликає `deepFreeze()`:

```javascript
buildOrderDTO(rawFormData, rawCartItems) {
  const safeCart = structuredClone(rawCartItems);
  if (!Array.isArray(safeCart) || safeCart.length === 0) {
    throw new Error("Неможливо оформити порожнє замовлення!");
  }

  const {
    client_name: rawName = "",
    client_phone: rawPhone = "",
    client_email: rawEmail = "",
    delivery_city: rawCity = "",
    delivery_branch: rawBranch = "",
    payment_type: rawPayment = "card_online",
    order_comment: rawComment = "",
    promo_code: rawPromo = "",
  } = rawFormData || {};

  // Санітизація, перевірка білого списку оплати, нормалізація items...
  const sanitizedOrder = Object.fromEntries(
    Object.entries(clientOrderObject).filter(([_, value]) => value !== null),
  );

  return deepFreeze(convertKeysToSnakeCase(sanitizedOrder));
}
```

### 4. Інтеграція в обробник `submit` форми замовлення

```javascript
orderForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const formDataObj = Object.fromEntries(new FormData(orderForm).entries());
  // ... валідація полів ...
  const orderDTO = orderService.buildOrderDTO(formDataObj, cart);
  const requestConfig = orderService.prepareRequestPayload(orderDTO);
  dtoPreviewOutput.textContent = JSON.stringify(orderDTO, null, 2);
  const result = orderService.parseServerResponse(mockServerResponse);
});
```

---

## Додаткові завдання

Реалізовано всі 4 додаткові завдання:

1. **`toCamelCase()` і `convertKeysToCamelCase()`** — зворотна рекурсивна трансформація серверної відповіді зі `snake_case` у клієнтський `camelCase` (викликається всередині `parseServerResponse()`).
2. **`sanitizeProductForCart(product)`** — використовує Rest-оператор (`const { description, rating, ...cartSnapshot } = product`), відсікаючи важкі поля `description` і `rating` перед збереженням у `localStorage`.
3. **`diffObjects(prevObj, nextObj)`** — на базі `Object.entries()` та `Object.hasOwn()` повертає об’єкт лише зі зміненими властивостями.
4. **Кнопка «📋 Копіювати JSON DTO» (`#copyDtoBtn`)** — копіює відформатований JSON DTO у буфер обміну через Clipboard API.

---

## Відповіді на контрольні запитання

1. **Різниця між Stack та Heap у JS і чому `{ a: 1 } === { a: 1 }` повертає `false`?**
   Примітиви (`number`, `string`, `boolean`, `null`, `undefined`, `symbol`, `bigint`) зберігаються безпосередньо в стеку (Stack) за значенням. Об’єкти й масиви зберігаються в купі (Heap), а змінна у стеку містить лише посилання (адресу пам’яті). Оператор `===` для об’єктів порівнює адреси в пам’яті, а два окремо створених об’єкти мають різні адреси, тому повертається `false`.

2. **Чому `const obj = { ... }` дозволяє змінювати властивості, і чим `Object.freeze()` відрізняється від `deepFreeze()`?**
   `const` забороняє переприсвоєння самої змінної (посилання), але не заморожує вміст об’єкта в купі. `Object.freeze()` забороняє змінювати/додавати/видаляти властивості лише на першому (поверхневому) рівні, тоді як `deepFreeze()` рекурсивно заморожує також усі вкладені об’єкти й масиви.

3. **Коли достатньо поверхневого копіювання, а коли потрібне глибоке?**
   Поверхневого копіювання (`{ ...obj }`, `Object.assign()`) достатньо для «пласких» об’єктів, усі властивості яких є примітивами (наприклад, `catalogState`). Якщо всередині є вкладені об’єкти або масиви (кошик, дані клієнта з адресою), поверхнева копія скопіює лише посилання, тому для повної ізоляції обов’язкове глибоке копіювання (`structuredClone()`).

4. **Обмеження `JSON.parse(JSON.stringify())` та переваги `structuredClone()`:**
   JSON-метод перетворює `Date` на рядок, втрачає `undefined`, `NaN`, `Infinity`, `Map`, `Set`, `RegExp`, а також падає на циклічних посиланнях. Нативний `structuredClone()` зберігає `Date`, `Map`, `Set`, `RegExp`, `undefined` і коректно обробляє циклічні посилання.

5. **Навіщо `Object.entries()` та `Object.fromEntries()` поєднують із `.map()` та `.filter()`?**
   У звичайних об’єктів немає методів `.map()` чи `.filter()`. `Object.entries()` перетворює об’єкт у масив пар `[key, value]`, що дозволяє декларативно фільтрувати (`value !== null`) або трансформувати ключі/значення (`toSnakeCase(key)`), а `Object.fromEntries()` збирає результат назад в об’єкт.

6. **Як працює патерн Options Object і навіщо `= {}` у параметрах?**
   Замість списку позиційних аргументів функція або конструктор приймає один об’єкт налаштувань із деструктуризацією та значеннями за замовчуванням: `constructor({ currency = 'USD' } = {})`. Значення `= {}` гарантує, що виклик без аргументів `new OrderProcessingService()` не спричинить `TypeError: Cannot destructure property of undefined`.

7. **Що таке DTO і навіщо прибирати UI-поля, санітизувати типи та переводити ключі в `snake_case`?**
   DTO (Data Transfer Object) — це чистий об’єкт даних, сформований строго під контракт API. Видалення UI-полів (`image`, `description`, `rating`) зменшує трафік і прибирає зайве сміття; санітизація та приведення типів захищають від некоректних значень; переведення в `snake_case` узгоджує формат із типовими REST-бекендами (Python/Django, PHP/Laravel, PostgreSQL).

8. **Навіщо `Object.hasOwn(obj, key)` та оператори `?.` і `??` при розборі відповіді сервера?**
   `Object.hasOwn(obj, key)` безпечно перевіряє власну властивість об’єкта навіть якщо в нього немає прототипу (`Object.create(null)`), не спрацьовуючи на успадковані ключі. Опціональний ланцюжок `?.` запобігає падінню `TypeError` при відсутніх проміжних полях (`rawJsonResponse?.data?.order_id`), а нульове злиття `??` задає резервне значення лише для `null` або `undefined` (зберігаючи валідні `0`, `false`, `""`).
