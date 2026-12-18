import {
  OrderProcessingService,
  sanitizeProductForCart,
} from "./orderService.js";
import {
  initPromoSlider,
  initScrollAnimations,
  refreshScrollAnimations,
  refreshIcons,
  showToast,
} from "./uiPlugins.js";

// Ключі Web Storage API (localStorage та sessionStorage)
const THEME_STORAGE_KEY = "techshop_theme";
const CART_STORAGE_KEY = "techshop_cart";
const FAVORITES_STORAGE_KEY = "techshop_favorites";
const DRAFT_ORDER_KEY = "techshop_order_draft";

// Ініціалізація сервісу обробки замовлень (ЛР №18)
const orderService = new OrderProcessingService({ currency: "USD" });
window.orderService = orderService;

// Глобальний масив усіх товарів, завантажених із FakeStoreAPI
let globalStoreProducts = [];

// ======================================================
// ЛР №17: ЄДИНИЙ СТАН КАТАЛОГУ ТА БІЛІ СПИСКИ (ALLOWLIST)
// ======================================================
const CATALOG_DEFAULTS = Object.freeze({
  q: "", // пошуковий запит
  category: "all", // категорія товару
  sort: "default", // критерій сортування
  page: 1, // номер сторінки пагінації
  perPage: 6, // кількість товарів на сторінці
  minPrice: "", // мінімальна ціна (додаткове завдання)
  maxPrice: "", // максимальна ціна (додаткове завдання)
});

const ALLOWED_SORTS = [
  "default",
  "price_asc",
  "price_desc",
  "title_asc",
  "rating_desc",
];
const ALLOWED_PER_PAGE = [4, 6, 8, 12];
const MAX_QUERY_LENGTH = 50;

let catalogState = { ...CATALOG_DEFAULTS };
let currentTotalPages = 1;

// Посилання на елементи панелі керування каталогом
const searchInput = document.getElementById("searchInput");
const categorySelect = document.getElementById("categorySelect");
const sortSelect = document.getElementById("sortSelect");
const perPageSelect = document.getElementById("perPageSelect");
const minPriceInput = document.getElementById("minPriceInput");
const maxPriceInput = document.getElementById("maxPriceInput");
const resetFiltersBtn = document.getElementById("resetFiltersBtn");
const shareLinkBtn = document.getElementById("shareLinkBtn");
const paginationContainer = document.getElementById("pagination");
const catalogInfo = document.getElementById("catalogInfo");

// ======================================================
// 1. ПЕРЕМИКАЧ ТЕМИ (Light / Dark Theme у localStorage)
// ======================================================
const themeToggleBtn = document.getElementById("themeToggleBtn");

function applyTheme(themeName) {
  const themeIcon = themeToggleBtn?.querySelector(".theme-icon");
  const themeText = themeToggleBtn?.querySelector(".theme-text");

  if (themeName === "dark") {
    document.body.classList.add("dark-theme");
    if (themeIcon) {
      themeIcon.innerHTML = '<i data-lucide="sun" class="ui-icon"></i>';
    }
    if (themeText) themeText.textContent = "Світла тема";
  } else {
    document.body.classList.remove("dark-theme");
    if (themeIcon) {
      themeIcon.innerHTML = '<i data-lucide="moon" class="ui-icon"></i>';
    }
    if (themeText) themeText.textContent = "Темна тема";
  }

  refreshIcons();
}

function initTheme() {
  const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);

  if (savedTheme) {
    applyTheme(savedTheme);
  } else {
    const prefersDark = window.matchMedia(
      "(prefers-color-scheme: dark)",
    ).matches;
    applyTheme(prefersDark ? "dark" : "light");
  }
}

if (themeToggleBtn) {
  themeToggleBtn.addEventListener("click", () => {
    const isCurrentlyDark = document.body.classList.contains("dark-theme");
    const newTheme = isCurrentlyDark ? "light" : "dark";

    applyTheme(newTheme);
    localStorage.setItem(THEME_STORAGE_KEY, newTheme);
  });
}

initTheme();

// ======================================================
// 2. ПЕРСИСТЕНТНИЙ КОШИК У localStorage
// ======================================================
function loadCartFromStorage() {
  const rawData = localStorage.getItem(CART_STORAGE_KEY);
  if (!rawData) {
    return [];
  }

  try {
    const parsedCart = JSON.parse(rawData);
    if (Array.isArray(parsedCart)) {
      return parsedCart.map((item) => ({
        ...item,
        title: item.title || item.name || "Товар",
        price: Number(item.price) || 0,
        quantity: Number(item.quantity) || 1,
      }));
    }
    return [];
  } catch (error) {
    console.error("Помилка парсингу кошика з localStorage:", error);
    localStorage.removeItem(CART_STORAGE_KEY);
    return [];
  }
}

function saveCartToStorage() {
  try {
    const serializedData = JSON.stringify(cart);
    localStorage.setItem(CART_STORAGE_KEY, serializedData);
  } catch (error) {
    console.error("Помилка збереження кошика у Web Storage:", error);
  }
}

let cart = loadCartFromStorage();

// ======================================================
// 3. ЧИТАННЯ, ВАЛІДАЦІЯ ТА СИНХРОНІЗАЦІЯ URL (URLSearchParams + History API)
// ======================================================
function parseValidPrice(rawValue) {
  if (rawValue === null || rawValue === undefined || String(rawValue).trim() === "") {
    return "";
  }
  const num = Number(rawValue);
  if (Number.isNaN(num) || !Number.isFinite(num) || num < 0) {
    return "";
  }
  return String(num);
}

// Читає стан каталогу з поточного URL та валідує кожен параметр
function readStateFromURL() {
  const params = new URLSearchParams(window.location.search);

  // 1. Пошуковий запит: обрізаємо пробіли та обмежуємо довжину
  const q = (params.get("q") || "").trim().slice(0, MAX_QUERY_LENGTH);

  // 2. Категорія (остаточна перевірка виконується після завантаження товарів)
  const category = params.get("category") || CATALOG_DEFAULTS.category;

  // 3. Сортування: лише значення з білого списку
  const rawSort = params.get("sort");
  const sort = ALLOWED_SORTS.includes(rawSort)
    ? rawSort
    : CATALOG_DEFAULTS.sort;

  // 4. Сторінка: лише ціле додатне число, інакше — 1
  const rawPage = Number.parseInt(params.get("page"), 10);
  const page =
    Number.isInteger(rawPage) && rawPage > 0
      ? rawPage
      : CATALOG_DEFAULTS.page;

  // 5. Кількість товарів на сторінці (додаткове завдання)
  const rawPerPage = Number.parseInt(params.get("perPage"), 10);
  const perPage = ALLOWED_PER_PAGE.includes(rawPerPage)
    ? rawPerPage
    : CATALOG_DEFAULTS.perPage;

  // 6. Діапазон цін (додаткове завдання)
  const minPrice = parseValidPrice(params.get("minPrice"));
  const maxPrice = parseValidPrice(params.get("maxPrice"));

  return { q, category, sort, page, perPage, minPrice, maxPrice };
}

function getAvailableCategories(products) {
  return [...new Set(products.map((product) => product.category))];
}

function validateCategory(category) {
  const categories = getAvailableCategories(globalStoreProducts);
  return categories.includes(category) ? category : CATALOG_DEFAULTS.category;
}

// Формує об'єкт URL без дефолтних параметрів
function buildCatalogURL(state) {
  const url = new URL(window.location.href);
  const params = new URLSearchParams();

  if (state.q) params.set("q", state.q);
  if (state.category !== CATALOG_DEFAULTS.category) {
    params.set("category", state.category);
  }
  if (state.sort !== CATALOG_DEFAULTS.sort) params.set("sort", state.sort);
  if (state.page !== CATALOG_DEFAULTS.page) {
    params.set("page", String(state.page));
  }
  if (state.perPage !== CATALOG_DEFAULTS.perPage) {
    params.set("perPage", String(state.perPage));
  }
  if (state.minPrice !== "") params.set("minPrice", state.minPrice);
  if (state.maxPrice !== "") params.set("maxPrice", state.maxPrice);

  url.search = params.toString();
  return url;
}

// Синхронізує адресний рядок зі станом каталогу ('push' або 'replace')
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

// ======================================================
// 4. КОНВЕЄР ОБРОБКИ ДАНИХ: ФІЛЬТРАЦІЯ → СОРТУВАННЯ → ПАГІНАЦІЯ
// ======================================================
function filterProducts(products, { q, category, minPrice, maxPrice }) {
  const normalizedQuery = q.toLowerCase();
  const minVal = minPrice !== "" ? Number(minPrice) : null;
  const maxVal = maxPrice !== "" ? Number(maxPrice) : null;

  return products.filter((product) => {
    const matchesQuery = product.title.toLowerCase().includes(normalizedQuery);
    const matchesCategory =
      category === "all" || product.category === category;
    const price = Number(product.price);
    const matchesMin = minVal === null || price >= minVal;
    const matchesMax = maxVal === null || price <= maxVal;

    return matchesQuery && matchesCategory && matchesMin && matchesMax;
  });
}

function sortProducts(products, sort) {
  const sorted = [...products];

  switch (sort) {
    case "price_asc":
      return sorted.sort((a, b) => a.price - b.price);
    case "price_desc":
      return sorted.sort((a, b) => b.price - a.price);
    case "title_asc":
      return sorted.sort((a, b) => a.title.localeCompare(b.title));
    case "rating_desc":
      return sorted.sort(
        (a, b) => (b.rating?.rate ?? 0) - (a.rating?.rate ?? 0),
      );
    default:
      return sorted;
  }
}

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

// ======================================================
// 5. РЕНДЕРИНГ КАТАЛОГУ, ІНФО-РЯДКА ТА ПАГІНАЦІЇ
// ======================================================
const container = document.querySelector(".products-grid");

function renderProducts(productsToDisplay) {
  if (!container) return;

  if (!productsToDisplay || productsToDisplay.length === 0) {
    container.innerHTML = `<p class="no-products">Товарів не знайдено</p>`;
    return;
  }

  container.innerHTML = productsToDisplay
    .map((product, index) => {
      const rate = product.rating?.rate;
      const count = product.rating?.count;
      const ratingHtml =
        rate !== undefined
          ? `<p class="product-rating">⭐ ${rate.toFixed(1)} (${count ?? 0})</p>`
          : "";

      return `
        <article class="product-card" draggable="true" data-id="${product.id}" data-aos="fade-up" data-aos-delay="${(index % 6) * 50}">
            <img src="${product.image}" alt="${product.title}" class="product-img" draggable="false">
            <h3 class="product-name">${product.title}</h3>
            <p class="product-price">$${Number(product.price).toFixed(2)}</p>
            ${ratingHtml}
            <button type="button" class="product-buy btn btn-buy" data-id="${product.id}">
                <i data-lucide="shopping-bag" class="ui-icon"></i>
                <span>Buy</span>
            </button>
        </article>
      `;
    })
    .join("");

  refreshIcons();
  refreshScrollAnimations();
}

function renderCatalogInfo(totalItems, startIndex, shownCount) {
  if (!catalogInfo) return;

  if (totalItems === 0) {
    // textContent захищає від XSS при відображенні запиту з URL
    catalogInfo.textContent = catalogState.q
      ? `За запитом «${catalogState.q}» нічого не знайдено`
      : "За обраними фільтрами товарів не знайдено";
    return;
  }

  const from = startIndex + 1;
  const to = startIndex + shownCount;
  catalogInfo.textContent = `Показано ${from}–${to} з ${totalItems} товарів`;
}

function renderPagination(currentPage, totalPages) {
  if (!paginationContainer) return;

  if (totalPages <= 1) {
    paginationContainer.innerHTML = "";
    return;
  }

  const pageNumbers = Array.from({ length: totalPages }, (_, i) => i + 1);

  paginationContainer.innerHTML = `
    <button type="button" class="page-btn" data-page="${currentPage - 1}"
      ${currentPage === 1 ? "disabled" : ""} aria-label="Попередня сторінка">‹</button>

    ${pageNumbers
      .map(
        (number) => `
      <button type="button" class="page-btn ${number === currentPage ? "is-active" : ""}"
        data-page="${number}"
        ${number === currentPage ? 'aria-current="page"' : ""}>${number}</button>
    `,
      )
      .join("")}

    <button type="button" class="page-btn" data-page="${currentPage + 1}"
      ${currentPage === totalPages ? "disabled" : ""} aria-label="Наступна сторінка">›</button>
  `;
}

function updateCatalog(historyMode = null) {
  const filtered = filterProducts(globalStoreProducts, catalogState);
  const sorted = sortProducts(filtered, catalogState.sort);
  const { items, totalItems, totalPages, currentPage, startIndex } =
    paginateProducts(sorted, catalogState.page, catalogState.perPage);

  currentTotalPages = totalPages;

  // Виправлення неіснуючої сторінки (наприклад, ?page=99)
  if (currentPage !== catalogState.page) {
    catalogState.page = currentPage;
    historyMode = historyMode || "replace";
  }

  renderProducts(items);
  renderPagination(currentPage, totalPages);
  renderCatalogInfo(totalItems, startIndex, items.length);

  if (historyMode) {
    syncURL(historyMode);
  }
}

function populateCategorySelect(products) {
  if (!categorySelect) return;

  const categories = getAvailableCategories(products);
  categorySelect.innerHTML = '<option value="all">Усі категорії</option>';

  categories.forEach((category) => {
    const option = document.createElement("option");
    option.value = category;
    option.textContent = category.charAt(0).toUpperCase() + category.slice(1);
    categorySelect.append(option);
  });
}

function applyStateToControls() {
  if (searchInput) searchInput.value = catalogState.q;
  if (categorySelect) categorySelect.value = catalogState.category;
  if (sortSelect) sortSelect.value = catalogState.sort;
  if (perPageSelect) perPageSelect.value = String(catalogState.perPage);
  if (minPriceInput) minPriceInput.value = catalogState.minPrice;
  if (maxPriceInput) maxPriceInput.value = catalogState.maxPrice;
}

// ======================================================
// 6. ОБРОБНИКИ ПАНЕЛІ КЕРУВАННЯ, DEBOUNCE, POPSTATE, CLIPBOARD
// ======================================================
function debounce(callback, delay = 300) {
  let timerId = null;
  return (...args) => {
    clearTimeout(timerId);
    timerId = setTimeout(() => callback(...args), delay);
  };
}

// Живий пошук з debounce (300 мс) + replaceState
if (searchInput) {
  const handleSearch = debounce((value) => {
    catalogState.q = value.trim().slice(0, MAX_QUERY_LENGTH);
    catalogState.page = 1;
    updateCatalog("replace");
  }, 300);

  searchInput.addEventListener("input", (event) =>
    handleSearch(event.target.value),
  );
}

// Фільтр за категорією (pushState)
if (categorySelect) {
  categorySelect.addEventListener("change", (event) => {
    catalogState.category = event.target.value;
    catalogState.page = 1;
    updateCatalog("push");
  });
}

// Сортування (pushState)
if (sortSelect) {
  sortSelect.addEventListener("change", (event) => {
    catalogState.sort = event.target.value;
    catalogState.page = 1;
    updateCatalog("push");
  });
}

// Кількість товарів на сторінці (pushState)
if (perPageSelect) {
  perPageSelect.addEventListener("change", (event) => {
    const value = Number.parseInt(event.target.value, 10);
    catalogState.perPage = ALLOWED_PER_PAGE.includes(value)
      ? value
      : CATALOG_DEFAULTS.perPage;
    catalogState.page = 1;
    updateCatalog("push");
  });
}

// Діапазон ціни (debounce + replaceState)
const handlePriceChange = debounce(() => {
  catalogState.minPrice = parseValidPrice(minPriceInput?.value);
  catalogState.maxPrice = parseValidPrice(maxPriceInput?.value);
  catalogState.page = 1;
  updateCatalog("replace");
}, 300);

if (minPriceInput) {
  minPriceInput.addEventListener("input", handlePriceChange);
}
if (maxPriceInput) {
  maxPriceInput.addEventListener("input", handlePriceChange);
}

// Скидання фільтрів (pushState)
if (resetFiltersBtn) {
  resetFiltersBtn.addEventListener("click", () => {
    catalogState = { ...CATALOG_DEFAULTS };
    applyStateToControls();
    updateCatalog("push");
  });
}

// Кнопка «Поділитися посиланням» (Clipboard API + Toastify)
if (shareLinkBtn) {
  shareLinkBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast("Посилання на добірку скопійовано!", "info");
    } catch (error) {
      console.error("Не вдалося скопіювати посилання:", error);
      window.prompt("Скопіюйте посилання вручну:", window.location.href);
    }
  });
}

// Делегування кліків пагінації (pushState)
if (paginationContainer) {
  paginationContainer.addEventListener("click", (event) => {
    const button = event.target.closest(".page-btn");
    if (!button || button.disabled) return;

    const targetPage = Number(button.dataset.page);
    if (targetPage === catalogState.page) return;

    catalogState.page = targetPage;
    updateCatalog("push");

    document
      .querySelector(".catalog-toolbar")
      ?.scrollIntoView({ behavior: "smooth" });
  });
}

// Навігація сторінками з клавіатури (← / →), коли фокус не в полі введення
document.addEventListener("keydown", (event) => {
  const tag = event.target?.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
  if (cartOverlay && !cartOverlay.classList.contains("hidden")) return;

  if (event.key === "ArrowLeft" && catalogState.page > 1) {
    catalogState.page -= 1;
    updateCatalog("push");
  } else if (
    event.key === "ArrowRight" &&
    catalogState.page < currentTotalPages
  ) {
    catalogState.page += 1;
    updateCatalog("push");
  }
});

// Обробка кнопок браузера «Назад / Вперед» (popstate)
window.addEventListener("popstate", (event) => {
  console.log("popstate → history.state:", event.state);

  catalogState = readStateFromURL();
  catalogState.category = validateCategory(catalogState.category);

  applyStateToControls();
  updateCatalog(); // без аргументу: не записуємо новий стан у history
});

// ======================================================
// 7. ЗАВАНТАЖЕННЯ ДАНИХ ІЗ FAKESTORE API (УСІ 20 ТОВАРІВ)
// ======================================================
async function fetchProducts() {
  try {
    const response = await fetch("https://fakestoreapi.com/products");

    if (!response.ok) {
      throw new Error(`HTTP помилка: ${response.status}`);
    }

    const realProducts = await response.json();
    return realProducts;
  } catch (error) {
    console.error("Помилка завантаження товарів:", error.message);
    throw error;
  }
}

// Делегування подій (клік Buy + Drag-and-Drop) на контейнер .products-grid
if (container) {
  container.addEventListener("click", (event) => {
    const buyBtn = event.target.closest(".btn-buy");
    if (buyBtn) {
      const productId = Number(buyBtn.dataset.id);
      console.log("Клік по товару з ID:", productId);
      addToCart(productId);
    }
  });

  container.addEventListener("dragstart", (event) => {
    const card = event.target.closest(".product-card");
    if (card) {
      event.dataTransfer.setData("text/plain", card.dataset.id);
      card.classList.add("dragging");
    }
  });

  container.addEventListener("dragend", (event) => {
    const card = event.target.closest(".product-card");
    if (card) {
      card.classList.remove("dragging");
    }
  });
}

async function initShop() {
  const loader = document.getElementById("loader");
  if (!container) return;

  if (loader) {
    loader.classList.remove("hidden");
  }
  container.innerHTML = "";

  try {
    const data = await fetchProducts();
    globalStoreProducts = data;

    if (loader) {
      loader.classList.add("hidden");
    }

    // 1. Заповнюємо список категорій з реальних даних
    populateCategorySelect(globalStoreProducts);

    // 2. Відновлюємо та валідуємо стан з адресного рядка
    catalogState = readStateFromURL();
    catalogState.category = validateCategory(catalogState.category);

    // 3. Переносимо стан у поля фільтрів
    applyStateToControls();

    // 4. Рендеримо каталог і нормалізуємо некоректні параметри в URL через replace
    updateCatalog("replace");

    // 5. Оновлюємо зону «Улюблене»
    renderFavoritesZone();
  } catch (error) {
    if (loader) {
      loader.classList.add("hidden");
    }
    container.innerHTML = `<p class="error">Помилка: ${error.message}</p>`;
  }
}

// ======================================================
// 8. БІЗНЕС-ЛОГІКА КОШИКА (ІМУТАБЕЛЬНІ ОНОВЛЕННЯ — ЛР №18)
// ======================================================
function toCartItemSnapshot(product) {
  return sanitizeProductForCart(product);
}

function updateCartQuantityImmutable(currentCart, productId, delta) {
  return currentCart
    .map((item) => {
      if (item.id !== Number(productId)) {
        return item;
      }
      return {
        ...item,
        quantity: item.quantity + delta,
      };
    })
    .filter((item) => item.quantity > 0);
}

function addToCart(productOrId) {
  const product =
    typeof productOrId === "object" && productOrId !== null
      ? productOrId
      : globalStoreProducts.find((item) => item.id === Number(productOrId));

  if (!product) return;

  const exists = cart.some((item) => item.id === product.id);
  cart = exists
    ? updateCartQuantityImmutable(cart, product.id, 1)
    : [...cart, toCartItemSnapshot(product)];

  saveCartToStorage();
  updateCartSummary();
  renderCartModalItems();
  showToast(`Додано в кошик: ${product.title}`, "success");
}

function changeCartQuantity(productId, delta) {
  cart = updateCartQuantityImmutable(cart, productId, delta);

  saveCartToStorage();
  updateCartSummary();
  renderCartModalItems();
}

function clearCart() {
  cart = [];
  localStorage.removeItem(CART_STORAGE_KEY);
  updateCartSummary();
  renderCartModalItems();
}

function calculateTotal() {
  return cart.reduce(
    (total, item) => total + Number(item.price) * item.quantity,
    0,
  );
}

function updateCartSummary() {
  const totalItems = cart.reduce((total, item) => total + item.quantity, 0);
  const subtotalSum = calculateTotal();

  const cartCounter = document.querySelector(".cart-counter");
  const modalTotalElement = document.getElementById("cartTotalSum");

  if (cartCounter) {
    cartCounter.textContent = totalItems;
  }
  if (modalTotalElement) {
    modalTotalElement.textContent = subtotalSum.toFixed(2);
  }

  console.log("Поточний кошик:", cart);
  console.log("Загальна сума:", `$${subtotalSum.toFixed(2)}`);

  return subtotalSum;
}

const cartButton = document.querySelector(".btn-cart");
const cartOverlay = document.getElementById("cartOverlay");
const closeBtn = document.getElementById("closeCartBtn");
const cartItemsContainer = document.getElementById("cartItemsContainer");
const cartTotalSum = document.getElementById("cartTotalSum");

function renderCartModalItems() {
  if (!cartItemsContainer || !cartTotalSum) return;

  if (cart.length === 0) {
    cartItemsContainer.innerHTML = `<p class="cart-empty">Кошик порожній.</p>`;
  } else {
    cartItemsContainer.innerHTML = cart
      .map(
        (item) => `
      <div class="cart-item">
        <img src="${item.image || "./assets/img/gibson-les-paul.jpg"}" alt="${item.title}" class="cart-item-img">
        <div class="cart-item-info">
          <div class="cart-item-title">${item.title}</div>
          <div class="cart-item-price">$${Number(item.price).toFixed(2)} × ${item.quantity} = $${(Number(item.price) * item.quantity).toFixed(2)}</div>
        </div>
        <div class="cart-item-controls">
          <button type="button" class="qty-btn" data-action="decrease" data-id="${item.id}" aria-label="Зменшити кількість">−</button>
          <span class="cart-item-qty">${item.quantity}</span>
          <button type="button" class="qty-btn" data-action="increase" data-id="${item.id}" aria-label="Збільшити кількість">+</button>
        </div>
      </div>
    `,
      )
      .join("");
  }

  cartTotalSum.textContent = calculateTotal().toFixed(2);
}

function openCartModal() {
  if (!cartOverlay) return;
  cartOverlay.classList.remove("hidden");
  renderCartModalItems();
  restoreOrderFormDraft();
}

function closeCartModal() {
  if (!cartOverlay) return;
  cartOverlay.classList.add("hidden");
}

if (cartButton) {
  cartButton.addEventListener("click", openCartModal);
}

if (closeBtn) {
  closeBtn.addEventListener("click", closeCartModal);
}

if (cartOverlay) {
  cartOverlay.addEventListener("click", (event) => {
    if (event.target === cartOverlay) {
      closeCartModal();
    }
  });
}

document.addEventListener("keydown", (event) => {
  if (
    event.key === "Escape" &&
    cartOverlay &&
    !cartOverlay.classList.contains("hidden")
  ) {
    closeCartModal();
  }
});

if (cartItemsContainer) {
  cartItemsContainer.addEventListener("click", (event) => {
    const btn = event.target.closest(".qty-btn");
    if (!btn) return;

    const productId = Number(btn.dataset.id);
    const delta = btn.dataset.action === "increase" ? 1 : -1;
    changeCartQuantity(productId, delta);
  });
}

// ======================================================
// 9. ПЕРСИСТЕНТНИЙ СПИСОК "УЛЮБЛЕНЕ" (localStorage)
// ======================================================
function loadFavoritesFromStorage() {
  try {
    const rawData = localStorage.getItem(FAVORITES_STORAGE_KEY);
    const parsed = rawData ? JSON.parse(rawData) : [];
    return Array.isArray(parsed) ? parsed.map(Number).filter(Boolean) : [];
  } catch (error) {
    console.error("Помилка завантаження Favorites:", error);
    return [];
  }
}

let favoriteProductIds = loadFavoritesFromStorage();

function saveFavoritesToStorage() {
  try {
    localStorage.setItem(
      FAVORITES_STORAGE_KEY,
      JSON.stringify(favoriteProductIds),
    );
  } catch (error) {
    console.error("Помилка збереження Favorites у Web Storage:", error);
  }
}

function renderFavoritesZone() {
  const favoritesZone = document.getElementById("favoritesZone");
  if (!favoritesZone) return;

  if (favoriteProductIds.length === 0) {
    favoritesZone.innerHTML =
      '<p class="empty-fav"><i data-lucide="heart" class="ui-icon"></i> Перетягніть сюди товари в Улюблене</p>';
    refreshIcons();
    return;
  }

  const favoriteItems = favoriteProductIds.map((id) => {
    const found = globalStoreProducts.find((product) => product.id === id);
    return found || { id, title: `Товар #${id}` };
  });

  favoritesZone.innerHTML = `
    <h4><i data-lucide="heart" class="ui-icon"></i> Обрані товари (${favoriteItems.length}):</h4>
    <div class="fav-chips">
      ${favoriteItems
        .map(
          (item) => `
        <span class="fav-chip" title="${item.title}">
          ${item.title.length > 18 ? `${item.title.substring(0, 18)}...` : item.title}
          <button type="button" class="btn-remove-fav" data-id="${item.id}" aria-label="Видалити з улюбленого">&times;</button>
        </span>
      `,
        )
        .join("")}
    </div>
  `;
  refreshIcons();
}

const favoritesZone = document.getElementById("favoritesZone");
if (favoritesZone) {
  favoritesZone.addEventListener("dragover", (event) => {
    event.preventDefault();
    favoritesZone.classList.add("drag-over");
  });

  favoritesZone.addEventListener("dragleave", (event) => {
    if (!favoritesZone.contains(event.relatedTarget)) {
      favoritesZone.classList.remove("drag-over");
    }
  });

  favoritesZone.addEventListener("drop", (event) => {
    event.preventDefault();
    favoritesZone.classList.remove("drag-over");

    const productId = Number(event.dataTransfer.getData("text/plain"));
    if (productId && !favoriteProductIds.includes(productId)) {
      favoriteProductIds.push(productId);
      saveFavoritesToStorage();
      renderFavoritesZone();
    }
  });

  favoritesZone.addEventListener("click", (event) => {
    if (event.target.classList.contains("btn-remove-fav")) {
      const idToRemove = Number(event.target.dataset.id);
      favoriteProductIds = favoriteProductIds.filter((id) => id !== idToRemove);
      saveFavoritesToStorage();
      renderFavoritesZone();
    }
  });
}

// ======================================================
// 10. ФОРМА ЗАМОВЛЕННЯ + DTO СЕРВІС (ЛР №18) + ЧЕРНЕТКА У sessionStorage
// ======================================================
const orderForm = document.getElementById("checkoutOrderForm");
const dtoPreviewOutput = document.getElementById("dtoPreviewOutput");
const dtoPreviewBox = document.getElementById("dtoPreviewBox");
const copyDtoBtn = document.getElementById("copyDtoBtn");
let lastFormattedDtoJson = "";

function saveOrderFormDraft() {
  if (!orderForm) return;

  const draftData = {
    clientName: document.getElementById("clientName")?.value || "",
    clientPhone: document.getElementById("clientPhone")?.value || "",
    clientEmail: document.getElementById("clientEmail")?.value || "",
    deliveryCity: document.getElementById("deliveryCity")?.value || "",
    deliveryBranch: document.getElementById("deliveryBranch")?.value || "",
    paymentType: document.getElementById("paymentType")?.value || "card_online",
    orderComment: document.getElementById("orderComment")?.value || "",
    orderPromo: document.getElementById("orderPromo")?.value || "",
  };

  try {
    sessionStorage.setItem(DRAFT_ORDER_KEY, JSON.stringify(draftData));
  } catch (error) {
    console.error("Помилка збереження чернетки замовлення:", error);
  }
}

function restoreOrderFormDraft() {
  const rawDraft = sessionStorage.getItem(DRAFT_ORDER_KEY);
  if (!rawDraft || !orderForm) return;

  try {
    const draft = JSON.parse(rawDraft);

    if (draft.clientName)
      document.getElementById("clientName").value = draft.clientName;
    if (draft.clientPhone)
      document.getElementById("clientPhone").value = draft.clientPhone;
    if (draft.clientEmail)
      document.getElementById("clientEmail").value = draft.clientEmail;
    if (draft.deliveryCity)
      document.getElementById("deliveryCity").value = draft.deliveryCity;
    if (draft.deliveryBranch)
      document.getElementById("deliveryBranch").value = draft.deliveryBranch;
    if (draft.paymentType)
      document.getElementById("paymentType").value = draft.paymentType;
    if (draft.orderComment)
      document.getElementById("orderComment").value = draft.orderComment;
    if (draft.orderPromo)
      document.getElementById("orderPromo").value = draft.orderPromo;
  } catch (error) {
    console.error("Помилка відновлення чернетки замовлення:", error);
  }
}

function validateCheckoutForm(name, phone, email, city) {
  let isValid = true;

  document.getElementById("nameError").textContent = "";
  document.getElementById("phoneError").textContent = "";
  document.getElementById("emailError").textContent = "";
  const cityError = document.getElementById("cityError");
  if (cityError) cityError.textContent = "";

  const words = name.split(" ").filter(Boolean);
  if (words.length < 2 || name.length < 5) {
    document.getElementById("nameError").textContent =
      "Введіть повне ім'я та прізвище (щонайменше 2 слова).";
    isValid = false;
  }

  const phonePattern = /^\+?380\d{9}$/;
  if (!phonePattern.test(phone)) {
    document.getElementById("phoneError").textContent =
      "Введіть коректний номер у форматі +380XXXXXXXXX.";
    isValid = false;
  }

  const emailPattern = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!emailPattern.test(email)) {
    document.getElementById("emailError").textContent =
      "Введіть дійсну поштову адресу (наприклад, user@mail.com).";
    isValid = false;
  }

  if (!city || city.length < 2) {
    if (cityError) {
      cityError.textContent = "Вкажіть місто доставки.";
    }
    isValid = false;
  }

  return isValid;
}

if (copyDtoBtn) {
  copyDtoBtn.addEventListener("click", async () => {
    if (!lastFormattedDtoJson) {
      showToast("Спочатку оформіть замовлення, щоб згенерувати JSON DTO.", "error");
      return;
    }

    try {
      await navigator.clipboard.writeText(lastFormattedDtoJson);
      showToast("DTO скопійовано в буфер обміну", "info");
    } catch (error) {
      console.error("Не вдалося скопіювати JSON DTO:", error);
      window.prompt("Скопіюйте JSON DTO вручну:", lastFormattedDtoJson);
    }
  });
}

if (orderForm) {
  orderForm.addEventListener("input", () => {
    saveOrderFormDraft();
  });

  orderForm.addEventListener("change", () => {
    saveOrderFormDraft();
  });

  orderForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const formDataObj = Object.fromEntries(new FormData(orderForm).entries());

    const cleanName = String(formDataObj.client_name || "")
      .trim()
      .replace(/\s+/g, " ");
    const cleanPhone = String(formDataObj.client_phone || "").replaceAll(
      /[\s\(\)\-]/g,
      "",
    );
    const cleanEmail = String(formDataObj.client_email || "")
      .trim()
      .toLowerCase();
    const cleanCity = String(formDataObj.delivery_city || "").trim();

    if (!validateCheckoutForm(cleanName, cleanPhone, cleanEmail, cleanCity)) {
      return;
    }

    try {
      // 1. Формуємо захищений глибоко заморожений DTO без мутації cart
      const orderDTO = orderService.buildOrderDTO(formDataObj, cart);
      window.lastOrderDTO = orderDTO;

      // 2. Готуємо HTTP payload для майбутнього fetch()
      const requestConfig = orderService.prepareRequestPayload(orderDTO);
      const formattedJson = JSON.stringify(orderDTO, null, 2);
      lastFormattedDtoJson = formattedJson;

      console.log("ЛР №18 — Заморожений DTO:", orderDTO);
      console.log("ЛР №18 — Payload для fetch():", requestConfig);

      if (dtoPreviewOutput) {
        dtoPreviewOutput.textContent = formattedJson;
      }
      if (dtoPreviewBox) {
        dtoPreviewBox.open = true;
      }

      // 3. Симуляція відповіді бекенда та її безпечний розбір
      const mockServerResponse = {
        success: true,
        status: 201,
        data: {
          order_id: `ORD-${Date.now()}`,
          created_at: new Date().toISOString(),
        },
      };

      const result = orderService.parseServerResponse(mockServerResponse);

      if (result.success) {
        showToast(
          `${result.confirmationMessage} Сума: $${Number(orderDTO.total_to_pay).toFixed(2)}`,
          "success",
        );
        clearCart();
        sessionStorage.removeItem(DRAFT_ORDER_KEY);
        orderForm.reset();
        refreshIcons();
      } else {
        showToast(result.error, "error");
      }
    } catch (error) {
      console.error("Помилка підготовки замовлення:", error.message);
      showToast(error.message, "error");
    }
  });
}

// ======================================================
// 11. МІЖВКЛАДОЧНА СИНХРОНІЗАЦІЯ ЧЕРЕЗ ПОДІЮ storage
// ======================================================
window.addEventListener("storage", (event) => {
  if (event.key === CART_STORAGE_KEY) {
    console.log("Виявлено зміну кошика в сусідній вкладці!");
    cart = loadCartFromStorage();
    updateCartSummary();
    renderCartModalItems();
  }

  if (event.key === THEME_STORAGE_KEY) {
    applyTheme(event.newValue || "light");
  }

  if (event.key === FAVORITES_STORAGE_KEY) {
    favoriteProductIds = loadFavoritesFromStorage();
    renderFavoritesZone();
  }
});

// ======================================================
// 12. СТАРТ ДОДАТКУ ТА ІНІЦІАЛІЗАЦІЯ CDN-ПЛАГІНІВ (ЛР №19)
// ======================================================
initPromoSlider();
initScrollAnimations();
refreshIcons();

// Додаткове завдання ЛР №19: інтерактивні кнопки у промо-слайдері Swiper
const promoSwiperEl = document.getElementById("promoSwiper");
if (promoSwiperEl) {
  promoSwiperEl.addEventListener("click", (event) => {
    const promoBtn = event.target.closest(".promo-action-btn");
    if (!promoBtn) return;

    const productId = Number(promoBtn.dataset.productId);
    const matched = globalStoreProducts.find((p) => p.id === productId);
    if (matched) {
      addToCart(matched);
    } else {
      showToast("Зачекайте завершення завантаження каталогу...", "info");
    }
  });
}

updateCartSummary();
renderCartModalItems();
renderFavoritesZone();
restoreOrderFormDraft();
initShop();

const footerForm = document.querySelector(".footer-form");
if (footerForm) {
  footerForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const emailInput = footerForm.querySelector('input[type="email"]');
    if (emailInput && emailInput.value.trim()) {
      showToast(`Дякуємо за підписку, ${emailInput.value.trim()}!`, "success");
      footerForm.reset();
    }
  });
}
