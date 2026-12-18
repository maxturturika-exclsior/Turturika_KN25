// Ключі Web Storage API (localStorage та sessionStorage)
const THEME_STORAGE_KEY = "techshop_theme";
const CART_STORAGE_KEY = "techshop_cart";
const FAVORITES_STORAGE_KEY = "techshop_favorites";
const DRAFT_ORDER_KEY = "techshop_order_draft";

// Глобальний масив товарів, завантажених із FakeStoreAPI
let globalStoreProducts = [];

// ======================================================
// 1. ПЕРЕМИКАЧ ТЕМИ (Light / Dark Theme у localStorage)
// ======================================================
const themeToggleBtn = document.getElementById("themeToggleBtn");

function applyTheme(themeName) {
  const themeIcon = themeToggleBtn?.querySelector(".theme-icon");
  const themeText = themeToggleBtn?.querySelector(".theme-text");

  if (themeName === "dark") {
    document.body.classList.add("dark-theme");
    if (themeIcon) themeIcon.textContent = "☀️";
    if (themeText) themeText.textContent = "Світла тема";
  } else {
    document.body.classList.remove("dark-theme");
    if (themeIcon) themeIcon.textContent = "🌙";
    if (themeText) themeText.textContent = "Темна тема";
  }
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
// 3. КАТАЛОГ ТОВАРІВ, FETCH API ТА ЖИВИЙ ПОШУК
// ======================================================
const container = document.querySelector(".products-grid");

function renderProducts(productsToDisplay) {
  if (!container) return;

  if (!productsToDisplay || productsToDisplay.length === 0) {
    container.innerHTML = `<p class="no-products">Товарів не знайдено</p>`;
    return;
  }

  container.innerHTML = productsToDisplay
    .map(
      (product) => `
        <article class="product-card" draggable="true" data-id="${product.id}">
            <img src="${product.image}" alt="${product.title}" class="product-img" draggable="false">
            <h3 class="product-name">${product.title}</h3>
            <p class="product-price">$${Number(product.price).toFixed(2)}</p>
            <button class="product-buy btn btn-buy" data-id="${product.id}">Buy</button>
        </article>
    `,
    )
    .join("");
}

async function fetchProducts() {
  try {
    const response = await fetch("https://fakestoreapi.com/products?limit=8");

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
    if (event.target.classList.contains("btn-buy")) {
      const productId = Number(event.target.dataset.id);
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

// Живий пошук по каталогу (input + trim/toLowerCase + filter/includes)
const searchInput = document.getElementById("searchInput");
const searchResultCount = document.getElementById("searchResultCount");

if (searchInput) {
  searchInput.addEventListener("input", (event) => {
    const searchQuery = event.target.value.trim().toLowerCase();

    const matchedProducts = globalStoreProducts.filter((product) =>
      product.title.toLowerCase().includes(searchQuery),
    );

    if (searchResultCount) {
      searchResultCount.textContent =
        searchQuery.length > 0
          ? `Знайдено товарів: ${matchedProducts.length}`
          : "";
    }

    renderProducts(matchedProducts);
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

    renderProducts(data);
    renderFavoritesZone();
  } catch (error) {
    if (loader) {
      loader.classList.add("hidden");
    }
    container.innerHTML = `<p class="error">Помилка: ${error.message}</p>`;
  }
}

// ======================================================
// 4. БІЗНЕС-ЛОГІКА КОШИКА ТА МОДАЛЬНОГО ВІКНА
// ======================================================
function addToCart(productOrId) {
  const product =
    typeof productOrId === "object" && productOrId !== null
      ? productOrId
      : globalStoreProducts.find((item) => item.id === Number(productOrId));

  if (!product) return;

  const existingCartItem = cart.find((item) => item.id === product.id);

  if (existingCartItem) {
    existingCartItem.quantity += 1;
  } else {
    cart.push({
      id: product.id,
      title: product.title,
      price: Number(product.price),
      image: product.image,
      quantity: 1,
    });
  }

  saveCartToStorage();
  updateCartSummary();
  renderCartModalItems();
}

function changeCartQuantity(productId, delta) {
  const itemIndex = cart.findIndex((item) => item.id === Number(productId));
  if (itemIndex === -1) return;

  cart[itemIndex].quantity += delta;

  if (cart[itemIndex].quantity <= 0) {
    cart.splice(itemIndex, 1);
  }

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
// 5. ПЕРСИСТЕНТНИЙ СПИСОК "УЛЮБЛЕНЕ" (localStorage)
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
      '<p class="empty-fav">⭐ Перетягніть сюди товари в Улюблене</p>';
    return;
  }

  const favoriteItems = favoriteProductIds.map((id) => {
    const found = globalStoreProducts.find((product) => product.id === id);
    return found || { id, title: `Товар #${id}` };
  });

  favoritesZone.innerHTML = `
    <h4>Обрані товари (${favoriteItems.length}):</h4>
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
// 6. ФОРМА ЗАМОВЛЕННЯ + ЧЕРНЕТКА У sessionStorage
// ======================================================
const orderForm = document.getElementById("checkoutOrderForm");

function saveOrderFormDraft() {
  if (!orderForm) return;

  const draftData = {
    clientName: document.getElementById("clientName")?.value || "",
    clientPhone: document.getElementById("clientPhone")?.value || "",
    clientEmail: document.getElementById("clientEmail")?.value || "",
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
    if (draft.orderPromo)
      document.getElementById("orderPromo").value = draft.orderPromo;
  } catch (error) {
    console.error("Помилка відновлення чернетки замовлення:", error);
  }
}

function validateCheckoutForm(name, phone, email) {
  let isValid = true;

  document.getElementById("nameError").textContent = "";
  document.getElementById("phoneError").textContent = "";
  document.getElementById("emailError").textContent = "";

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

  return isValid;
}

function completeCheckoutProcess(name, phone, email, promo) {
  if (cart.length === 0) {
    alert("Ваш кошик порожній! Спочатку додайте товари до кошика.");
    return;
  }

  const subtotal = calculateTotal();

  let discountPercent = 0;
  if (promo === "SALE10") {
    discountPercent = 10;
  }

  const discountAmount = Number(
    (subtotal * (discountPercent / 100)).toFixed(2),
  );
  const finalAmount = Math.max(
    0,
    Number((subtotal - discountAmount).toFixed(2)),
  );

  const orderData = {
    customer: { name, phone, email },
    items: cart.map((item) => ({
      id: item.id,
      title: item.title,
      quantity: item.quantity,
      price: Number(item.price),
      cost: Number((Number(item.price) * item.quantity).toFixed(2)),
    })),
    promoCode: promo || null,
    discountAmount,
    totalToPay: finalAmount,
    createdAt: new Date().toISOString(),
  };

  console.log("Замовлення сформовано (JSON Payload):", orderData);
  alert(
    `Дякуємо, ${name}! Замовлення на суму $${finalAmount.toFixed(2)}${discountPercent ? ` (знижка ${discountPercent}%)` : ""} успішно прийнято.`,
  );

  // Очищаємо кошик у localStorage, чернетку у sessionStorage та форму
  clearCart();
  sessionStorage.removeItem(DRAFT_ORDER_KEY);
  orderForm.reset();
  closeCartModal();
}

if (orderForm) {
  orderForm.addEventListener("input", () => {
    saveOrderFormDraft();
  });

  orderForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const formData = new FormData(orderForm);
    const rawName = formData.get("clientName") || "";
    const rawPhone = formData.get("clientPhone") || "";
    const rawEmail = formData.get("clientEmail") || "";
    const rawPromo = formData.get("orderPromo") || "";

    const cleanName = rawName.trim().replace(/\s+/g, " ");
    const cleanPhone = rawPhone.replaceAll(/[\s\(\)\-]/g, "");
    const cleanEmail = rawEmail.trim().toLowerCase();
    const cleanPromo = rawPromo.trim().toUpperCase();

    if (!validateCheckoutForm(cleanName, cleanPhone, cleanEmail)) {
      return;
    }

    completeCheckoutProcess(cleanName, cleanPhone, cleanEmail, cleanPromo);
  });
}

// ======================================================
// 7. МІЖВКЛАДОЧНА СИНХРОНІЗАЦІЯ ЧЕРЕЗ ПОДІЮ storage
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
// 8. СТАРТ ДОДАТКУ
// ======================================================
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
      alert(`Дякуємо за підписку, ${emailInput.value.trim()}!`);
      footerForm.reset();
    }
  });
}
