// Старий масив `const products = [...]` більше не використовуємо (дані приходять із FakeStoreAPI).
/*
const products = [
  {
    id: 1,
    title: "Gibson Les Paul",
    price: 2500,
    category: "electric",
    image: "./assets/img/gibson-les-paul.jpg",
  },
  ...
];
*/

// Глобальний масив товарів, завантажених із сервера
let globalStoreProducts = [];

// Ініціалізація кошика (з відновленням стану з localStorage)
let cart = (JSON.parse(localStorage.getItem("cart")) || []).map((item) => ({
  ...item,
  title: item.title || item.name || "Товар",
  price: Number(item.price) || 0,
  quantity: Number(item.quantity) || 1,
}));

const container = document.querySelector(".products-grid");

// 1. Окрема функція генерації карток товарів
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

// Справжнє завантаження товарів із публічного FakeStoreAPI
async function fetchProducts() {
  try {
    // 1. Надсилаємо мережевий GET-запит
    const response = await fetch("https://fakestoreapi.com/products?limit=8");

    // 2. Перевіряємо чи статус відповіді ОК (200-299)
    if (!response.ok) {
      throw new Error(`HTTP помилка: ${response.status}`);
    }

    // 3. Розпаковуємо тіло відповіді з JSON у звичайний масив JavaScript
    const realProducts = await response.json();
    return realProducts;
  } catch (error) {
    console.error("Помилка завантаження товарів:", error.message);
    throw error;
  }
}

// Делегування подій (Event Delegation) на весь контейнер карток
if (container) {
  container.addEventListener("click", (event) => {
    // Якщо клік був на елементі з класом 'btn-buy'
    if (event.target.classList.contains("btn-buy")) {
      const productId = Number(event.target.dataset.id);
      console.log("Клік по товару з ID:", productId);

      const selectedProduct = globalStoreProducts.find(
        (p) => p.id === productId,
      );

      if (selectedProduct) {
        addToCart(selectedProduct);
      }
    }
  });

  // Делегування подій початку та кінця перетягування (Drag-and-Drop)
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

// Живий пошук товарів по каталогу (подія input + trim/toLowerCase + filter/includes)
const searchInput = document.getElementById("searchInput");
const searchResultCount = document.getElementById("searchResultCount");

if (searchInput) {
  searchInput.addEventListener("input", (event) => {
    // 1. Нормалізація введеного тексту
    const searchQuery = event.target.value.trim().toLowerCase();

    // 2. Декларативна фільтрація масиву товарів за назвою
    const matchedProducts = globalStoreProducts.filter((product) =>
      product.title.toLowerCase().includes(searchQuery),
    );

    // 3. Відображення кількості знайдених збігів
    if (searchResultCount) {
      if (searchQuery.length > 0) {
        searchResultCount.textContent = `Знайдено товарів: ${matchedProducts.length}`;
      } else {
        searchResultCount.textContent = "";
      }
    }

    // 4. Перемальовуємо вітрину каталогу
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
  } catch (error) {
    if (loader) {
      loader.classList.add("hidden");
    }
    container.innerHTML = `<p class="error">Помилка: ${error.message}</p>`;
  }
}

function addToCart(product) {
  const existingItem = cart.find((item) => item.id === product.id);

  if (existingItem) {
    existingItem.quantity += 1;
  } else {
    cart.push({ ...product, quantity: 1 });
  }

  localStorage.setItem("cart", JSON.stringify(cart));
  updateCartSummary();
}

function calculateTotal() {
  return cart.reduce(
    (total, item) => total + Number(item.price) * item.quantity,
    0,
  );
}

// Агрегація кількості та суми кошика через reduce()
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

  renderCartItems();

  console.log("Поточний кошик:", cart);
  console.log("Загальна сума:", `$${subtotalSum.toFixed(2)}`);

  return subtotalSum;
}

// Збереження сумісності зі старою назвою функції
function updateUI() {
  return updateCartSummary();
}

// Логіка модального вікна кошика
const cartButton = document.querySelector(".btn-cart");
const cartOverlay = document.getElementById("cartOverlay");
const closeBtn = document.getElementById("closeCartBtn");
const cartItemsContainer = document.getElementById("cartItemsContainer");
const cartTotalSum = document.getElementById("cartTotalSum");

function renderCartItems() {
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
  renderCartItems();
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
    const action = btn.dataset.action;
    const item = cart.find((i) => i.id === productId);
    if (!item) return;

    if (action === "increase") {
      item.quantity += 1;
    } else if (action === "decrease") {
      item.quantity -= 1;
      if (item.quantity <= 0) {
        cart = cart.filter((i) => i.id !== productId);
      }
    }

    localStorage.setItem("cart", JSON.stringify(cart));
    updateCartSummary();
  });
}

// Збір, санітизація та валідація форми оформлення замовлення (FormData + RegExp)
const orderForm = document.getElementById("checkoutOrderForm");

function validateCheckoutForm(name, phone, email) {
  let isValid = true;

  document.getElementById("nameError").textContent = "";
  document.getElementById("phoneError").textContent = "";
  document.getElementById("emailError").textContent = "";

  // 1. Валідація ПІБ: щонайменше 2 слова та довжина від 5 символів
  const words = name.split(" ").filter(Boolean);
  if (words.length < 2 || name.length < 5) {
    document.getElementById("nameError").textContent =
      "Введіть повне ім'я та прізвище (щонайменше 2 слова).";
    isValid = false;
  }

  // 2. Валідація українського мобільного номера через RegExp
  const phonePattern = /^\+?380\d{9}$/;
  if (!phonePattern.test(phone)) {
    document.getElementById("phoneError").textContent =
      "Введіть коректний номер у форматі +380XXXXXXXXX.";
    isValid = false;
  }

  // 3. Валідація електронної пошти через RegExp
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

  // 1. Базова вартість товарів через reduce()
  const subtotal = cart.reduce(
    (sum, item) => sum + Number(item.price) * item.quantity,
    0,
  );

  // 2. Застосування знижки за промокодом SALE10 (10%)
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

  // 3. Формування підсумкового JSON-об'єкта замовлення
  const orderData = {
    customer: {
      name,
      phone,
      email,
    },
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

  // Очищаємо кошик, localStorage та скидаємо форму
  cart = [];
  localStorage.setItem("cart", JSON.stringify(cart));
  updateCartSummary();
  orderForm.reset();

  if (typeof closeCartModal === "function") {
    closeCartModal();
  }
}

if (orderForm) {
  orderForm.addEventListener("submit", (event) => {
    // 1. Зупиняємо дефолтне перезавантаження сторінки
    event.preventDefault();

    // 2. Збираємо значення форми через FormData
    const formData = new FormData(orderForm);

    const rawName = formData.get("clientName") || "";
    const rawPhone = formData.get("clientPhone") || "";
    const rawEmail = formData.get("clientEmail") || "";
    const rawPromo = formData.get("orderPromo") || "";

    // 3. Санітизація та очищення введених даних методами рядків
    const cleanName = rawName.trim().replace(/\s+/g, " ");
    const cleanPhone = rawPhone.replaceAll(/[\s\(\)\-]/g, "");
    const cleanEmail = rawEmail.trim().toLowerCase();
    const cleanPromo = rawPromo.trim().toUpperCase();

    // 4. Перевірка валідності даних
    const isFormValid = validateCheckoutForm(cleanName, cleanPhone, cleanEmail);
    if (!isFormValid) {
      return;
    }

    // 5. Оформлення фінального замовлення
    completeCheckoutProcess(cleanName, cleanPhone, cleanEmail, cleanPromo);
  });
}

// Логіка зони "Улюбленого" (Drag-and-Drop Dropzone)
const favoritesZone = document.getElementById("favoritesZone");
const favoritesList = document.getElementById("favoritesList");
let favorites = JSON.parse(localStorage.getItem("favorites")) || [];

function renderFavorites() {
  if (!favoritesList) return;
  favoritesList.innerHTML = favorites
    .map(
      (fav) => `
      <div class="fav-item" data-id="${fav.id}">
        <span>Товар #${fav.id}${fav.title ? ` — ${fav.title}` : ""}</span>
        <button type="button" class="fav-remove-btn" data-id="${fav.id}" aria-label="Видалити з улюбленого">&times;</button>
      </div>
    `,
    )
    .join("");
}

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
    if (!productId) return;

    const alreadyFavorite = favorites.some((fav) => fav.id === productId);
    if (!alreadyFavorite) {
      const product = globalStoreProducts.find((p) => p.id === productId);
      favorites.push({
        id: productId,
        title: product ? product.title : "",
      });
      localStorage.setItem("favorites", JSON.stringify(favorites));
      renderFavorites();
    }
  });

  favoritesZone.addEventListener("click", (event) => {
    const removeBtn = event.target.closest(".fav-remove-btn");
    if (!removeBtn) return;

    const productId = Number(removeBtn.dataset.id);
    favorites = favorites.filter((fav) => fav.id !== productId);
    localStorage.setItem("favorites", JSON.stringify(favorites));
    renderFavorites();
  });
}

renderFavorites();
updateCartSummary();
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
