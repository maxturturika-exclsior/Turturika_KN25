// ===================== ЛР №19: ініціалізація CDN-плагінів =====================

/**
 * Безпечно ініціалізує або оновлює SVG-іконки Lucide у поточному DOM
 */
export function refreshIcons() {
  if (
    typeof window !== "undefined" &&
    typeof window.lucide !== "undefined" &&
    typeof window.lucide.createIcons === "function"
  ) {
    window.lucide.createIcons();
  }
}

/**
 * Ініціалізує промо-слайдер Swiper з адаптивними брейкпоінтами
 */
export function initPromoSlider() {
  const sliderEl = document.getElementById("promoSwiper");
  if (!sliderEl || typeof window.Swiper === "undefined") {
    console.warn(
      "ЛР №19: Swiper не завантажено або елемент #promoSwiper відсутній.",
    );
    return null;
  }

  return new window.Swiper("#promoSwiper", {
    slidesPerView: 1,
    spaceBetween: 16,
    loop: true,
    autoplay: {
      delay: 4000,
      disableOnInteraction: false,
      pauseOnMouseEnter: true,
    },
    pagination: {
      el: ".swiper-pagination",
      clickable: true,
    },
    navigation: {
      nextEl: ".swiper-button-next",
      prevEl: ".swiper-button-prev",
    },
    breakpoints: {
      640: {
        slidesPerView: 2,
        spaceBetween: 20,
      },
      1024: {
        slidesPerView: 3,
        spaceBetween: 24,
      },
    },
  });
}

/**
 * Ініціалізує бібліотеку анімацій при прокрутці AOS
 * із повагою до системного налаштування prefers-reduced-motion: reduce
 */
export function initScrollAnimations() {
  if (typeof window.AOS === "undefined") {
    console.warn("ЛР №19: бібліотеку AOS не завантажено.");
    return;
  }

  window.AOS.init({
    duration: 550,
    easing: "ease-out-cubic",
    once: true,
    offset: 40,
    disable: () =>
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  });
}

/**
 * Оновлює позиції елементів AOS після динамічної зміни каталогу
 */
export function refreshScrollAnimations() {
  if (
    typeof window !== "undefined" &&
    typeof window.AOS !== "undefined" &&
    typeof window.AOS.refresh === "function"
  ) {
    window.AOS.refresh();
  }
}

/**
 * Показує неблокуюче toast-сповіщення через Toastify.js
 * @param {string} message - текст повідомлення
 * @param {'success'|'error'|'info'} type - тип сповіщення
 */
export function showToast(message, type = "info") {
  if (typeof window === "undefined" || typeof window.Toastify !== "function") {
    // Graceful degradation: якщо CDN Toastify недоступний
    console.log(`[Toast ${type}]:`, message);
    return;
  }

  const backgroundByType = {
    success: "linear-gradient(135deg, #16a34a, #15803d)",
    error: "linear-gradient(135deg, #dc2626, #b91c1c)",
    info: "linear-gradient(135deg, #2563eb, #1d4ed8)",
  };

  window
    .Toastify({
      text: message,
      duration: 3200,
      close: true,
      gravity: "top",
      position: "right",
      stopOnFocus: true,
      style: {
        background: backgroundByType[type] || backgroundByType.info,
        borderRadius: "8px",
        boxShadow: "0 8px 20px rgba(0, 0, 0, 0.22)",
        fontSize: "14px",
        fontFamily: '"Oswald", sans-serif',
      },
    })
    .showToast();
}

// Експонуємо у window для зручного тестування в DevTools Console
if (typeof window !== "undefined") {
  window.refreshIcons = refreshIcons;
  window.initPromoSlider = initPromoSlider;
  window.initScrollAnimations = initScrollAnimations;
  window.refreshScrollAnimations = refreshScrollAnimations;
  window.showToast = showToast;
}
