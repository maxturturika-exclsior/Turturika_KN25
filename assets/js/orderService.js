// ===================== ЛР №18: демонстрація Shallow vs Deep Copy =====================

export function runCopyExperiment() {
  const originalOrder = {
    id: "ORD-100",
    createdAt: new Date(),
    customer: {
      name: "Олена",
      address: { city: "Київ" },
    },
    extraNote: undefined,
  };

  // 1. Поверхнева копія (Spread): копіюється лише верхній рівень
  const shallowCopy = { ...originalOrder };
  shallowCopy.customer.address.city = "Львів";

  console.log(
    "Оригінал після зміни shallowCopy:",
    originalOrder.customer.address.city,
  );
  // 'Львів' — вкладений об'єкт customer.address мутовано!

  // Повертаємо початкове значення для чистоти тесту
  originalOrder.customer.address.city = "Київ";

  // 2. Клонування через JSON: втрачає Date (стає рядком) і видаляє undefined
  const jsonCopy = JSON.parse(JSON.stringify(originalOrder));
  console.log(
    "JSON createdAt instanceof Date:",
    jsonCopy.createdAt instanceof Date,
  ); // false
  console.log("JSON has extraNote:", Object.hasOwn(jsonCopy, "extraNote")); // false

  // 3. Сучасний стандарт structuredClone(): повна ізоляція та збереження Date
  const deepCopy = structuredClone(originalOrder);
  deepCopy.customer.address.city = "Одеса";

  console.log(
    "Оригінал після зміни deepCopy:",
    originalOrder.customer.address.city,
  ); // 'Київ'
  console.log(
    "deepCopy createdAt instanceof Date:",
    deepCopy.createdAt instanceof Date,
  ); // true
  console.log("deepCopy has extraNote:", Object.hasOwn(deepCopy, "extraNote")); // true
}

// ===================== ЛР №18: утиліти ключів, заморожування та порівняння =====================

// Перетворює рядок із camelCase у snake_case: "clientUnitCost" -> "client_unit_cost"
export function toSnakeCase(str) {
  return str.replace(/([A-Z])/g, "_$1").toLowerCase();
}

// Рекурсивно трансформує всі ключі об'єкта або масиву об'єктів у snake_case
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

// Додаткове завдання: зворотна трансформація snake_case -> camelCase
export function toCamelCase(str) {
  return str.replace(/_([a-z0-9])/g, (_, char) => char.toUpperCase());
}

export function convertKeysToCamelCase(data) {
  if (Array.isArray(data)) {
    return data.map((item) => convertKeysToCamelCase(item));
  }

  if (data !== null && typeof data === "object" && !(data instanceof Date)) {
    return Object.fromEntries(
      Object.entries(data).map(([key, value]) => [
        toCamelCase(key),
        convertKeysToCamelCase(value),
      ]),
    );
  }

  return data;
}

// Рекурсивно заморожує об'єкт і всі його вкладені об'єкти та масиви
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

// Додаткове завдання: порівняння двох об'єктів (повертає лише змінені поля)
export function diffObjects(prevObj = {}, nextObj = {}) {
  const safePrev = prevObj && typeof prevObj === "object" ? prevObj : {};
  const safeNext = nextObj && typeof nextObj === "object" ? nextObj : {};

  return Object.fromEntries(
    Object.entries(safeNext).filter(([key, nextValue]) => {
      if (!Object.hasOwn(safePrev, key)) return true;
      const prevValue = safePrev[key];

      if (
        prevValue &&
        nextValue &&
        typeof prevValue === "object" &&
        typeof nextValue === "object"
      ) {
        return JSON.stringify(prevValue) !== JSON.stringify(nextValue);
      }

      return !Object.is(prevValue, nextValue);
    }),
  );
}

// Додаткове завдання: відсікання зайвих полів товару перед збереженням у кошик (Rest-оператор)
export function sanitizeProductForCart(product) {
  const { description, rating, ...cartSnapshot } = product;
  return {
    ...cartSnapshot,
    price: Number(cartSnapshot.price),
    quantity: 1,
  };
}

// ===================== ЛР №18: сервісний шар замовлення =====================

export class OrderProcessingService {
  constructor({
    apiEndpoint = "https://api.techshop.ua/v1/orders",
    allowedPaymentMethods = ["card_online", "cash_on_delivery", "apple_pay"],
    currency = "USD",
  } = {}) {
    this.apiEndpoint = apiEndpoint;
    this.currency = currency;
    // Заморожуємо копію білого списку методів оплати
    this.allowedPaymentMethods = Object.freeze([...allowedPaymentMethods]);
  }

  /**
   * Формує очищений, нормалізований і заморожений DTO замовлення
   * @param {Object} rawFormData - сирі дані з HTML-форми
   * @param {Array} rawCartItems - масив товарів із кошика
   * @returns {Object} глибоко заморожений DTO у форматі snake_case
   */
  buildOrderDTO(rawFormData, rawCartItems) {
    // 1. Ізолюємо кошик через structuredClone, щоб не мутувати стан у пам'яті / localStorage
    const safeCart = structuredClone(rawCartItems);

    if (!Array.isArray(safeCart) || safeCart.length === 0) {
      throw new Error("Неможливо оформити порожнє замовлення!");
    }

    // 2. Деструктуризація полів форми з перейменуванням та значеннями за замовчуванням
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

    // 3. Санітизація даних покупця
    const cleanCustomer = {
      fullName: String(rawName).trim().replace(/\s+/g, " "),
      phone: String(rawPhone).replace(/[^\d+]/g, "").trim(),
      email: String(rawEmail).trim().toLowerCase(),
    };

    if (!cleanCustomer.fullName || cleanCustomer.phone.length < 10) {
      throw new Error("Перевірте коректність імені та номера телефону!");
    }

    // 4. Перевірка методу оплати за білим списком
    const paymentMethod = this.allowedPaymentMethods.includes(rawPayment)
      ? rawPayment
      : "card_online";

    // 5. Нормалізація товарів кошика через деструктуризацію в параметрах map()
    const cleanItems = safeCart.map(({ id, quantity = 1, price }) => {
      const parsedQty = Number.parseInt(quantity, 10);
      const parsedPrice = Number.parseFloat(price);

      if (Number.isNaN(parsedQty) || parsedQty <= 0) {
        throw new Error(`Некоректна кількість товару з ID ${id}`);
      }

      if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
        throw new Error(`Некоректна ціна товару з ID ${id}`);
      }

      return {
        productId: id,
        quantity: parsedQty,
        clientUnitCost: Number(parsedPrice.toFixed(2)),
      };
    });

    // 6. Розрахунок підсумкової суми та можливої знижки за промокодом SALE10
    const normalizedPromo = String(rawPromo).trim().toUpperCase();
    const subtotal = cleanItems.reduce(
      (sum, item) => sum + item.clientUnitCost * item.quantity,
      0,
    );
    const discountPercent = normalizedPromo === "SALE10" ? 10 : 0;
    const discountAmount = Number(
      (subtotal * (discountPercent / 100)).toFixed(2),
    );
    const totalToPay = Math.max(
      0,
      Number((subtotal - discountAmount).toFixed(2)),
    );

    // 7. Збирання проміжного клієнтського об'єкта (camelCase)
    const parsedBranch = Number.parseInt(rawBranch, 10);
    const clientOrderObject = {
      customer: cleanCustomer,
      delivery: {
        city: String(rawCity).trim(),
        branchId:
          Number.isInteger(parsedBranch) && parsedBranch > 0
            ? parsedBranch
            : null,
      },
      paymentMethod,
      comment: String(rawComment).trim() || null,
      promoCode: normalizedPromo || null,
      discountAmount: discountAmount > 0 ? discountAmount : null,
      totalToPay,
      items: cleanItems,
      currency: this.currency,
      clientTimestamp: new Date().toISOString(),
    };

    // 8. Видалення необов'язкових null-властивостей на верхньому рівні через Object.entries / fromEntries
    const sanitizedOrder = Object.fromEntries(
      Object.entries(clientOrderObject).filter(([_, value]) => value !== null),
    );

    // 9. Конвертація ключів у snake_case для бекенда
    const serverPayloadDTO = convertKeysToSnakeCase(sanitizedOrder);

    // 10. Глибоке заморожування перед поверненням
    return deepFreeze(serverPayloadDTO);
  }

  /**
   * Готує конфігурацію HTTP-запиту для майбутньої відправки через fetch()
   */
  prepareRequestPayload(orderDTO) {
    return {
      url: this.apiEndpoint,
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=UTF-8",
        Accept: "application/json",
      },
      body: JSON.stringify(orderDTO),
    };
  }

  /**
   * Безпечно розбирає відповідь сервера з використанням ?., ?? та Object.hasOwn()
   */
  parseServerResponse(rawJsonResponse) {
    const orderId = rawJsonResponse?.data?.order_id ?? "UNKNOWN";
    const status = rawJsonResponse?.status ?? 500;
    const isSuccess = rawJsonResponse?.success === true;

    if (
      !rawJsonResponse ||
      !isSuccess ||
      Object.hasOwn(rawJsonResponse, "error")
    ) {
      const errorMessage =
        rawJsonResponse?.error?.message ?? "Помилка обробки замовлення сервером";
      return {
        success: false,
        status,
        error: errorMessage,
      };
    }

    const clientData = rawJsonResponse?.data
      ? convertKeysToCamelCase(rawJsonResponse.data)
      : {};

    return {
      success: true,
      orderId,
      status,
      data: clientData,
      confirmationMessage: `Дякуємо! Ваше замовлення #${orderId} успішно сформовано.`,
    };
  }
}

// Експонуємо утиліти у глобальну область для зручного тестування у DevTools Console
if (typeof window !== "undefined") {
  window.runCopyExperiment = runCopyExperiment;
  window.toSnakeCase = toSnakeCase;
  window.convertKeysToSnakeCase = convertKeysToSnakeCase;
  window.toCamelCase = toCamelCase;
  window.convertKeysToCamelCase = convertKeysToCamelCase;
  window.deepFreeze = deepFreeze;
  window.diffObjects = diffObjects;
  window.sanitizeProductForCart = sanitizeProductForCart;
  window.OrderProcessingService = OrderProcessingService;
}
