const products = [
  {
    id: 1,
    title: "Gibson Les Paul",
    price: 2500,
    category: "electric",
    image: "./assets/img/gibson-les-paul.jpg",
  },
  {
    id: 2,
    title: "Jackson JS series",
    price: 300,
    category: "electric",
    image: "./assets/img/jackson-js.jpg",
  },
  {
    id: 3,
    title: "Fender Stratocaster",
    price: 1000,
    category: "electric",
    image: "./assets/img/fender-stratocaster.jpg",
  },
  {
    id: 4,
    title: "Yamaha FG800 Acoustic",
    price: 230,
    category: "acoustic",
    image: "./assets/img/yamaha-fg800.jpg",
  },
  {
    id: 5,
    title: "Taylor 214ce Acoustic",
    price: 1100,
    category: "acoustic",
    image: "./assets/img/taylor-214ce.jpg",
  },
  {
    id: 6,
    title: "Fender Player Precision Bass",
    price: 850,
    category: "bass",
    image: "./assets/img/fender-precision-bass.jpg",
  },
  {
    id: 7,
    title: "Ibanez SR300E Bass",
    price: 380,
    category: "bass",
    image: "./assets/img/ibanez-sr300e.jpg",
  },
  {
    id: 8,
    title: "BOSS DS-1 Distortion Pedal",
    price: 70,
    category: "accessories",
    image: "./assets/img/boss-ds1.jpg",
  },
];

// Ініціалізація кошика (з відновленням стану з localStorage)
let cart = (JSON.parse(localStorage.getItem("cart")) || []).map((item) => {
  const matchedProduct = products.find(
    (p) => p.id === item.id || p.title === (item.title || item.name),
  );
  return {
    ...(matchedProduct || {}),
    ...item,
    title: item.title || item.name || matchedProduct?.title || "Товар",
    quantity: Number(item.quantity) || 1,
  };
});

const container = document.querySelector(".products-grid");

// Допоміжна функція затримки на базі Promise
function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Симуляція асинхронного запиту товарів із сервера
function fetchProducts() {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      // Штучно симулюємо успішну відповідь від сервера
      resolve(products);

      // Можна також симулювати помилку розкоментувавши рядок нижче:
      // reject(new Error("Не вдалося підключитися до бази даних"));
    }, 1500); // 1.5 секунди затримки
  });
}

// Делегування подій (Event Delegation) на весь контейнер карток
if (container) {
  container.addEventListener("click", (event) => {
    // Якщо клік був на елементі з класом 'btn-buy'
    if (event.target.classList.contains("btn-buy")) {
      // 1. Отримуємо ID товару з data-атрибута кнопки (рядок конвертуємо в число)
      const productId = Number(event.target.dataset.id);

      // 2. Шукаємо весь об'єкт товару в оригінальному масиві `products`
      const selectedProduct = products.find((p) => p.id === productId);

      // 3. Додаємо в Кошик
      if (selectedProduct) {
        addToCart(selectedProduct);
      }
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
  container.innerHTML = ""; // Очищаємо сітку

  try {
    // 2. Чекаємо 1.5 секунди на "відповідь сервера"
    const data = await fetchProducts();

    // 3. Сервер відповів (успіх) — ховаємо спінер
    if (loader) {
      loader.classList.add("hidden");
    }

    // 4. Малюємо картки товарів
    const htmlString = data
      .map(
        (product) => `
        <article class="product-card">
            <img src="${product.image}" alt="${product.title}" class="product-img">
            <h3 class="product-name">${product.title}</h3>
            <p class="product-price">${product.price.toLocaleString("en-US")} $</p>
            <button class="product-buy btn btn-buy" data-id="${product.id}">Buy</button>
        </article>
    `,
      )
      .join("");

    container.innerHTML = htmlString;
  } catch (error) {
    // Якщо сталася помилка сервера (reject)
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
    (total, item) => total + item.price * item.quantity,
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

  console.log("Поточний кошик:", cart);
  console.log("Загальна сума:", calculateTotal(), "$");
}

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
