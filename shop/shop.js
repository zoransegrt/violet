(function () {
  const STORAGE_KEY = "violet_cart";
  const products = Array.from(document.querySelectorAll(".js-product"));
  const badge = document.querySelector("[data-cart-badge]");

  function splitCSV(value) {
    return (value || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }

  function fillSelect(selectEl, items, placeholder) {
    selectEl.innerHTML = "";
    const ph = document.createElement("option");
    ph.value = "";
    ph.textContent = placeholder;
    selectEl.appendChild(ph);
    items.forEach((item) => {
      const opt = document.createElement("option");
      opt.value = item;
      opt.textContent = item;
      selectEl.appendChild(opt);
    });
  }

  function getCart() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    } catch {
      return [];
    }
  }

  function setCart(items) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    window.dispatchEvent(new Event("violet_cart_updated"));
  }

  function computeCount(items) {
    return Array.isArray(items) ? items.length : 0;
  }

  function renderBadge() {
    if (!badge) return;
    const count = computeCount(getCart());
    badge.textContent = String(count);
    badge.hidden = count <= 0;
  }

  /* =========================
     ✅ REVEAL (fade-in on scroll)
     ========================= */
  function setupReveal() {
    const elements = Array.from(document.querySelectorAll(".reveal"));
    if (!elements.length) return;

    if (!("IntersectionObserver" in window)) {
      elements.forEach((el) => el.classList.add("is-visible"));
      return;
    }

    const io = new IntersectionObserver(
      (entries, obs) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("is-visible");
          obs.unobserve(entry.target);
        }
      },
      {
        threshold: 0.12,
        rootMargin: "0px 0px -10% 0px",
      },
    );

    elements.forEach((el) => io.observe(el));
  }

  function init() {
    renderBadge();
    setupReveal();

    window.addEventListener("storage", (e) => {
      if (e.key !== STORAGE_KEY) return;
      renderBadge();
    });

    window.addEventListener("violet_cart_updated", renderBadge);
  }

  init();

  function createQtyControl(initial = 1) {
    const wrap = document.createElement("div");
    wrap.className = "qty-row";
    wrap.innerHTML = `
      <span class="qty-label">Količina</span>
      <div class="qty">
        <button class="qty-btn js-qdec" type="button" aria-label="Smanji">−</button>
        <span class="qty-val js-qval">${initial}</span>
        <button class="qty-btn js-qinc" type="button" aria-label="Povećaj">+</button>
      </div>
    `;

    const dec = wrap.querySelector(".js-qdec");
    const inc = wrap.querySelector(".js-qinc");
    const val = wrap.querySelector(".js-qval");

    const state = { qty: initial };

    function sync() {
      val.textContent = String(state.qty);
      dec.disabled = state.qty <= 1;
    }

    dec.addEventListener("click", () => {
      state.qty = Math.max(1, state.qty - 1);
      sync();
    });

    inc.addEventListener("click", () => {
      state.qty = state.qty + 1;
      sync();
    });

    sync();

    return {
      el: wrap,
      getQty: () => state.qty,
      reset: () => {
        state.qty = 1;
        sync();
      },
    };
  }

  products.forEach((card) => {
    const toggleBtn = card.querySelector(".js-toggle");
    const options = card.querySelector(".product-options");

    const flowerSelect = card.querySelector(".js-flower-color");
    const bouquetFlowersSelect = card.querySelector(".js-bouquet-flowers");
    const addBtn = card.querySelector(".js-add-to-cart");

    const flowerColors = splitCSV(card.dataset.flowerColors);
    const bouquetFlowers = splitCSV(card.dataset.bouquetFlowers);

    const isBouquet = Boolean(bouquetFlowersSelect);

    if (bouquetFlowersSelect) {
      fillSelect(bouquetFlowersSelect, bouquetFlowers, "Izaberi cveće");

      if (flowerSelect) {
        flowerSelect.disabled = true;
        flowerSelect.innerHTML = `<option value="">Izaberi cveće prvo</option>`;
      }

      bouquetFlowersSelect.addEventListener("change", () => {
        const chosenFlower = bouquetFlowersSelect.value;

        if (!chosenFlower) {
          if (flowerSelect) {
            flowerSelect.disabled = true;
            flowerSelect.innerHTML = `<option value="">Izaberi cveće prvo</option>`;
          }
          return;
        }

        if (flowerSelect) {
          fillSelect(flowerSelect, flowerColors, "Izaberi boju cveća");
          flowerSelect.disabled = false;
        }
      });
    } else {
      if (flowerSelect) fillSelect(flowerSelect, flowerColors, "Izaberi boju");
    }

    toggleBtn?.addEventListener("click", () => {
      if (!options) return;
      const isHidden = options.hasAttribute("hidden");
      if (isHidden) options.removeAttribute("hidden");
      else options.setAttribute("hidden", "");
    });

    let qtyControl = null;
    if (!isBouquet && options) {
      qtyControl = createQtyControl(1);
      const actions = options.querySelector(".opt-actions");
      if (actions) options.insertBefore(qtyControl.el, actions);
    }

    addBtn?.addEventListener("click", () => {
      const title = card.dataset.title || "Proizvod";

      const priceMin = Number(card.dataset.priceMin || "");
      const priceMax = Number(card.dataset.priceMax || "");
      const priceSingle = Number(card.dataset.price || 0);

      const chosenFlowerType = bouquetFlowersSelect
        ? bouquetFlowersSelect.value
        : "";
      const chosenFlowerColor = flowerSelect ? flowerSelect.value : "";

      if (bouquetFlowersSelect && !chosenFlowerType) {
        alert("Izaberi cveće u buketu.");
        return;
      }
      if (!chosenFlowerColor) {
        alert("Izaberi boju cveća.");
        return;
      }

      const qty = qtyControl ? qtyControl.getQty() : 1;

      const cart = getCart();
      cart.push({
        id: crypto?.randomUUID ? crypto.randomUUID() : String(Date.now()),
        title,
        price:
          Number.isFinite(priceMin) &&
          Number.isFinite(priceMax) &&
          priceMin &&
          priceMax
            ? `${priceMin}-${priceMax}`
            : priceSingle,
        flowerType: chosenFlowerType || null,
        flowerColor: chosenFlowerColor,
        wrapColor: null, // ✅ folija uklonjena
        qty,
        addedAt: new Date().toISOString(),
      });

      setCart(cart);
      renderBadge();
      qtyControl?.reset();

      const oldText = addBtn.textContent;
      addBtn.textContent = "Dodato!";
      addBtn.disabled = true;
      setTimeout(() => {
        addBtn.textContent = oldText;
        addBtn.disabled = false;
      }, 900);
    });
  });
})();
