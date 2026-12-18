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

    // console.log("Дані з сервера:", realProducts);
    return realProducts;
  } catch (error) {
    console.error("Помилка завантаження товарів:", error.message);
    // Прокидаємо помилку далі, щоб спінер зник і користувач побачив повідомлення
    throw error;
  }
}

// Делегування подій (Event Delegation) на весь контейнер карток
if (container) {
  container.addEventListener("click", (event) => {
    // Якщо клік був на елементі з класом 'btn-buy'
    if (event.target.classList.contains("btn-buy")) {
      // 1. Отримуємо ID товару з data-атрибута кнопки (рядок конвертуємо в число)
      const productId = Number(event.target.dataset.id);
      console.log("Клік по товару з ID:", productId);

      // 2. Шукаємо весь об'єкт товару в завантаженому масиві `globalStoreProducts`
      const selectedProduct = globalStoreProducts.find(
        (p) => p.id === productId,
      );

      // 3. Додаємо в Кошик
      if (selectedProduct) {
        addToCart(selectedProduct);
      }
    }
  });

  // Делегування подій початку та кінця перетягування (Drag-and-Drop)
  container.addEventListener("dragstart", (event) => {
    const card = event.target.closest(".product-card");
    if (card) {
      // Зберігаємо ID товару в буфер обміну Drag-and-Drop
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

  // 1. Показуємо спінер
  if (loader) {
    loader.classList.remove("hidden");
  }
  container.innerHTML = "";

  try {
    // 2. Завантажуємо реальні товари з FakeStoreAPI
    const data = await fetchProducts();
    globalStoreProducts = data;

    // 3. Сервер відповів (успіх) — ховаємо спінер
    if (loader) {
      loader.classList.add("hidden");
    }

    // 4. Малюємо картки товарів із JSON-даних (з draggable="true" для Drag-and-Drop)
    const htmlString = data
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

    container.innerHTML = htmlString;
  } catch (error) {
    // Якщо сталася помилка мережі або сервера
    if (loader) {
      loader.classList.add("hidden");
    }
    container.innerHTML = `<p class="error">Помилка: ${error.message}</p>`;
  }
}

function addToCart(product) {
  // Перевіряємо (через метод find) чи існує вже такий товар
  const existingItem = cart.find((item) => item.id === product.id);

  if (existingItem) {
    // Якщо товар вже в кошику, просто збільшуємо кількість у властивості `quantity`
    existingItem.quantity += 1;
  } else {
    // Інакше додаємо новий об'єкт у масив, встановлюючи початкову кількість = 1 (Spread оператор)
    cart.push({ ...product, quantity: 1 });
  }

  // Зберігаємо оновлений кошик у localStorage
  localStorage.setItem("cart", JSON.stringify(cart));

  updateUI(); // Викликаємо оновлення екрану
}

function calculateTotal() {
  return cart.reduce(
    (total, item) => total + Number(item.price) * item.quantity,
    0,
  );
}

function updateUI() {
  const cartCounter = document.querySelector(".cart-counter");
  // Рахуємо загальну кількість товарів (включаючи > 1 одного типу)
  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);

  if (cartCounter) {
    cartCounter.textContent = totalItems;
  }

  renderCartItems();

  console.log("Поточний кошик:", cart);
  console.log("Загальна сума:", `$${calculateTotal().toFixed(2)}`);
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

// Закриття кліком по темному фону (оверлею) повз вікно
if (cartOverlay) {
  cartOverlay.addEventListener("click", (event) => {
    if (event.target === cartOverlay) {
      closeCartModal();
    }
  });
}

// Закриття клавішею Escape
document.addEventListener("keydown", (event) => {
  if (
    event.key === "Escape" &&
    cartOverlay &&
    !cartOverlay.classList.contains("hidden")
  ) {
    closeCartModal();
  }
});

// Делегування кліків на кнопках +/- всередині модального вікна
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
    updateUI();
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
  // Дозволяємо кидання (без preventDefault подія drop не спрацює)
  favoritesZone.addEventListener("dragover", (event) => {
    event.preventDefault();
    favoritesZone.classList.add("drag-over");
  });

  // Коли курсор залишає зону — прибираємо підсвітку
  favoritesZone.addEventListener("dragleave", (event) => {
    if (!favoritesZone.contains(event.relatedTarget)) {
      favoritesZone.classList.remove("drag-over");
    }
  });

  // Обробка моменту "кидання" (відпускання миші)
  favoritesZone.addEventListener("drop", (event) => {
    event.preventDefault();
    favoritesZone.classList.remove("drag-over");

    // Дістаємо збережений ID товару з буфера обміну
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

  // Делегування кліку на кнопку видалення з улюбленого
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
updateUI();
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
