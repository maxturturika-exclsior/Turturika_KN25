const products = [
  {
    id: 1,
    title: "Gibson Les Paul",
    price: 2500,
    category: "electric",
    image: "https://cdn.long-mcquade.com/files/399530/lg_379d76f66f556600b4122cbab3a441b7.png",
  },
  {
    id: 2,
    title: "Jackson JS series",
    price: 300,
    category: "electric",
    image: "https://cdn.long-mcquade.com/files/124510/lg_1_1_0704233.jpg",
  },
  {
    id: 3,
    title: "Fender Stratocaster",
    price: 1000,
    category: "electric",
    image: "https://cdn.long-mcquade.com/files/77854/lg_1_1_491887.jpg",
  },
  {
    id: 4,
    title: "Yamaha FG800 Acoustic",
    price: 230,
    category: "acoustic",
    image: "https://placehold.co/300x200/f5f5f5/111111/png?text=Yamaha+FG800",
  },
  {
    id: 5,
    title: "Taylor 214ce Acoustic",
    price: 1100,
    category: "acoustic",
    image: "https://placehold.co/300x200/f5f5f5/111111/png?text=Taylor+214ce",
  },
  {
    id: 6,
    title: "Fender Player Precision Bass",
    price: 850,
    category: "bass",
    image: "https://placehold.co/300x200/f5f5f5/111111/png?text=Fender+Precision+Bass",
  },
  {
    id: 7,
    title: "Ibanez SR300E Bass",
    price: 380,
    category: "bass",
    image: "https://placehold.co/300x200/f5f5f5/111111/png?text=Ibanez+SR300E",
  },
  {
    id: 8,
    title: "BOSS DS-1 Distortion Pedal",
    price: 70,
    category: "accessories",
    image: "https://placehold.co/300x200/f5f5f5/111111/png?text=BOSS+DS-1",
  },
];

const container = document.querySelector(".products-grid");

// Використовуємо .map() щоб перетворити масив об'єктів на масив HTML-рядків
const htmlString = products
  .map((product) => {
    return `
        <article class="product-card">
            <img src="${product.image}" alt="${product.title}" class="product-img">
            <h3 class="product-name">${product.title}</h3>
            <p class="product-price">${product.price.toLocaleString("en-US")} $</p>
            <button class="product-buy btn-buy" data-id="${product.id}">Buy</button>
        </article>
    `;
  })
  .join("");

// Вставляємо згенерований HTML на сторінку
if (container) {
  container.innerHTML = htmlString;

  container.addEventListener("click", (event) => {
    const buyBtn = event.target.closest(".btn-buy");
    if (!buyBtn) return;

    const productId = Number(buyBtn.dataset.id);
    const product = products.find((item) => item.id === productId);
    if (product) {
      addToCart(product.title, product.price);
    }
  });
}

function addToCart(name, price) {
  const cart = JSON.parse(localStorage.getItem("cart")) || [];
  cart.push({ name, price });
  localStorage.setItem("cart", JSON.stringify(cart));
  alert(`${name} додано в кошик!`);
  updateCartCount();
}

function updateCartCount() {
  const cart = JSON.parse(localStorage.getItem("cart")) || [];
  const link = document.getElementById("cart-link");
  if (link) {
    link.innerText = `CART (${cart.length})`;
  }
}

updateCartCount();
