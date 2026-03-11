(function () {
  const STORAGE_KEY = "violet_cart";

  /* =========================================================
     FORMSPREE (AJAX)
     ========================================================= */
  const FORMSPREE_ENDPOINT = "https://formspree.io/f/myknkdgr";
  const CLEAR_CART_ON_SUCCESS = true;

  const cartEmpty = document.getElementById("cartEmpty");
  const cartContent = document.getElementById("cartContent");
  const cartList = document.getElementById("cartList");
  const sumCount = document.getElementById("sumCount");
  const sumTotal = document.getElementById("sumTotal");
  const clearBtn = document.querySelector(".js-clear");

  const badge = document.querySelector("[data-cart-badge]");
  const checkoutBtn = document.getElementById("checkoutBtn");

  const orderSuccess = document.querySelector("[data-order-success]");
  const orderError = document.querySelector("[data-order-error]");
  const orderPreview = document.querySelector("[data-order-preview]");
  const orderPreviewText = document.querySelector("[data-order-preview-text]");

  const orderForm = document.getElementById("orderForm");

  /* ===== toast popup ===== */
  let toastTimer = null;

  function showToast(message, type = "success") {
    const existing = document.querySelector("[data-toast]");
    if (existing) existing.remove();

    const el = document.createElement("div");
    el.setAttribute("data-toast", "");
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    el.className = `toast toast--${type}`;
    el.innerHTML = `
      <div class="toast__inner">
        <div class="toast__msg">${message}</div>
        <button class="toast__close" type="button" aria-label="Zatvori">×</button>
      </div>
    `;

    document.body.appendChild(el);
    void el.offsetHeight;
    el.classList.add("is-visible");

    el.querySelector(".toast__close").addEventListener("click", () =>
      hideToast(el),
    );

    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => hideToast(el), 3200);
  }

  function hideToast(el) {
    if (!el) return;
    el.classList.remove("is-visible");
    window.setTimeout(() => el.remove(), 240);
  }

  function ensureToastStyles() {
    if (document.getElementById("toastStyles")) return;

    const style = document.createElement("style");
    style.id = "toastStyles";
    style.textContent = `
      .toast{
        position: fixed;
        left: 50%;
        bottom: 22px;
        transform: translateX(-50%) translateY(16px);
        opacity: 0;
        z-index: 9999;
        transition: opacity 220ms ease, transform 220ms ease;
        width: min(520px, calc(100% - 28px));
        pointer-events: none;
      }
      .toast.is-visible{
        opacity: 1;
        transform: translateX(-50%) translateY(0);
        pointer-events: auto;
      }
      .toast__inner{
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 12px 14px;
        border-radius: 16px;
        border: 1px solid rgba(0,0,0,0.08);
        box-shadow: 0 22px 52px -30px rgba(0,0,0,0.55);
        backdrop-filter: blur(8px);
      }
      .toast--success .toast__inner{
        background: rgba(46,160,67,0.92);
        border-color: rgba(255,255,255,0.22);
        color: #fff;
      }
      .toast--error .toast__inner{
        background: rgba(220,38,38,0.92);
        border-color: rgba(255,255,255,0.22);
        color: #fff;
      }
      .toast__msg{
        font-weight: 800;
        letter-spacing: 0.01em;
      }
      .toast__close{
        width: 34px;
        height: 34px;
        border-radius: 12px;
        border: 1px solid rgba(255,255,255,0.24);
        background: rgba(255,255,255,0.12);
        color: #fff;
        cursor: pointer;
        font-size: 20px;
        line-height: 1;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      .toast__close:hover{
        background: rgba(255,255,255,0.18);
      }
    `;
    document.head.appendChild(style);
  }

  ensureToastStyles();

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

  function computeBadgeCount(items) {
    return Array.isArray(items) ? items.length : 0;
  }

  function renderBadge() {
    if (!badge) return;
    const count = computeBadgeCount(getCart());
    badge.textContent = String(count);
    badge.hidden = count <= 0;
  }

  function parsePrice(price) {
    if (typeof price === "number" && Number.isFinite(price)) return price;

    if (typeof price === "string") {
      const normalized = price.replace("–", "-").trim();
      const parts = normalized.split("-").map((p) => Number(p.trim()));
      const nums = parts.filter((n) => Number.isFinite(n) && n > 0);
      if (nums.length === 1) return nums[0];
      if (nums.length >= 2) return Math.round((nums[0] + nums[1]) / 2);
    }
    return 0;
  }

  function formatRSD(value) {
    const n = Math.max(0, Math.round(value));
    return `${n.toLocaleString("sr-RS")} RSD`;
  }

  function buildOrderSummary(cart) {
    const safe = Array.isArray(cart) ? cart : [];

    let totalQty = 0;
    let totalSum = 0;

    const lines = safe.map((it, idx) => {
      const qty = Number(it.qty || 1);
      const unit = parsePrice(it.price);

      totalQty += qty;
      totalSum += unit * qty;

      const title = it.title || "Proizvod";
      const flowerColor = it.flowerColor ? `, boja: ${it.flowerColor}` : "";

      return `${idx + 1}. ${title}${flowerColor} — količina: ${qty}`;
    });

    const text = [
      "PORUDŽBINA:",
      ...lines,
      "",
      `Ukupno komada: ${totalQty}`,
      `Ukupna cena (procena): ${formatRSD(totalSum)}`,
    ].join("\n");

    return { text, totalQty, totalSum };
  }

  function buildPayload(customer, summary) {
    return {
      // Formspree specijalna polja (često rade i u JSON modu)
      _subject: "Nova porudžbina - Cvećara Violet",

      // customer
      fullName: customer.fullName,
      phone: customer.phone,
      email: customer.email,
      city: customer.city,
      address: customer.address,
      note: customer.note || "",

      // order as 1 field
      order_item: summary.text,
      total_qty: summary.totalQty,
      total_sum_rsd: Math.round(summary.totalSum || 0),

      page: window.location.href,
      sent_at: new Date().toISOString(),
    };
  }

  function getCustomerFromForm() {
    if (!orderForm) return null;
    const fd = new FormData(orderForm);

    return {
      fullName: String(fd.get("fullName") || "").trim(),
      email: String(fd.get("email") || "").trim(),
      phone: String(fd.get("phone") || "").trim(),
      city: String(fd.get("city") || "").trim(),
      address: String(fd.get("address") || "").trim(),
      note: String(fd.get("note") || "").trim(),

      // honeypot
      gotcha: String(fd.get("_gotcha") || "").trim(),
    };
  }

  function validateCustomer(customer) {
    if (!customer) return { ok: false, msg: "Forma nije pronađena." };

    // honeypot
    if (customer.gotcha) return { ok: false, msg: "Neispravan unos." };

    if (!customer.fullName || customer.fullName.length < 3)
      return { ok: false, msg: "Unesi ime i prezime." };
    if (!customer.email || !customer.email.includes("@"))
      return { ok: false, msg: "Unesi ispravan email." };
    if (!customer.phone || customer.phone.length < 6)
      return { ok: false, msg: "Unesi broj telefona." };
    if (!customer.city || customer.city.length < 2)
      return { ok: false, msg: "Unesi grad." };
    if (!customer.address || customer.address.length < 4)
      return { ok: false, msg: "Unesi adresu." };
    return { ok: true, msg: "" };
  }

  function setPreviewText(text) {
    if (!orderPreview || !orderPreviewText) return;
    orderPreviewText.textContent = text || "";
    orderPreview.hidden = !text;
  }

  async function submitToFormspree(payload) {
    const res = await fetch(FORMSPREE_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      let msg = `Greška (${res.status})`;
      try {
        const data = await res.json();
        if (data?.error) msg = `${msg}: ${data.error}`;
      } catch {
        // ignore
      }
      throw new Error(msg);
    }

    return res;
  }

  function showSuccess() {
    if (orderError) orderError.hidden = true;
    if (orderSuccess) orderSuccess.hidden = false;
    window.setTimeout(() => {
      if (orderSuccess) orderSuccess.hidden = true;
    }, 4500);

    showToast("Uspešno ste poručili.", "success");
  }

  function showError(message) {
    if (orderSuccess) orderSuccess.hidden = true;

    const text =
      message || "Došlo je do greške pri slanju porudžbine. Pokušaj ponovo.";

    if (orderError) {
      orderError.textContent = text;
      orderError.hidden = false;
      window.setTimeout(() => {
        orderError.hidden = true;
      }, 6500);
    }

    showToast(text, "error");
  }

  function showEmptyState() {
    if (cartList) cartList.innerHTML = "";
    if (sumCount) sumCount.textContent = "0";
    if (sumTotal) sumTotal.textContent = "0 RSD";

    if (cartEmpty) cartEmpty.hidden = false;
    if (cartContent) cartContent.hidden = true;

    if (orderSuccess) orderSuccess.hidden = true;
    if (orderError) orderError.hidden = true;

    setPreviewText("");
    renderBadge();
  }

  function render() {
    const cart = getCart();

    if (!cartList || !cartEmpty || !cartContent || !sumCount || !sumTotal) {
      renderBadge();
      return;
    }

    if (!cart.length) {
      showEmptyState();
      return;
    }

    cartEmpty.hidden = true;
    cartContent.hidden = false;

    cartList.innerHTML = "";

    let totalQty = 0;
    let totalSum = 0;

    cart.forEach((item) => {
      const qty = Number(item.qty || 1);
      const unit = parsePrice(item.price);

      totalQty += qty;
      totalSum += unit * qty;

      const meta = [];
      if (item.flowerType) meta.push(`Cveće: ${item.flowerType}`);
      if (item.flowerColor) meta.push(`Boja: ${item.flowerColor}`);

      const el = document.createElement("div");
      el.className = "item";
      el.innerHTML = `
        <div class="item-main">
          <p class="item-title">${item.title || "Proizvod"}</p>
          <p class="item-meta">${meta.length ? meta.join(" • ") : "—"}</p>
          <div class="item-price">~ ${formatRSD(unit)} / kom</div>
        </div>

        <div class="item-actions">
          <div class="qty" aria-label="Količina">
            <button class="qty-btn js-dec" type="button" aria-label="Smanji">−</button>
            <span class="qty-val">${qty}</span>
            <button class="qty-btn js-inc" type="button" aria-label="Povećaj">+</button>
          </div>

          <button class="remove-btn js-remove" type="button">Ukloni</button>
        </div>
      `;

      el.querySelector(".js-inc").addEventListener("click", () => {
        const next = getCart().map((it) =>
          it.id === item.id ? { ...it, qty: Number(it.qty || 1) + 1 } : it,
        );
        setCart(next);
        render();
      });

      el.querySelector(".js-dec").addEventListener("click", () => {
        const current = getCart();

        const next = current
          .map((it) => {
            if (it.id !== item.id) return it;
            const currentQty = Number(it.qty || 1);
            return { ...it, qty: currentQty - 1 };
          })
          .filter((it) => Number(it.qty || 0) > 0);

        setCart(next);
        render();
      });

      el.querySelector(".js-remove").addEventListener("click", () => {
        const next = getCart().filter((it) => it.id !== item.id);
        setCart(next);
        render();
      });

      cartList.appendChild(el);
    });

    sumCount.textContent = String(totalQty);
    sumTotal.textContent = formatRSD(totalSum);

    const summary = buildOrderSummary(cart);
    setPreviewText(summary.text);

    renderBadge();
  }

  clearBtn?.addEventListener("click", () => {
    setCart([]);
    showEmptyState();
  });

  orderForm?.addEventListener("submit", async (e) => {
    e.preventDefault();

    const cart = getCart();
    if (!cart.length) {
      showError("Korpa je prazna.");
      return;
    }

    const customer = getCustomerFromForm();
    const v = validateCustomer(customer);
    if (!v.ok) {
      showError(v.msg);
      return;
    }

    const summary = buildOrderSummary(cart);
    const payload = buildPayload(customer, summary);

    const oldText = checkoutBtn ? checkoutBtn.textContent : "";
    if (checkoutBtn) {
      checkoutBtn.textContent = "Šaljem...";
      checkoutBtn.setAttribute("aria-busy", "true");
      checkoutBtn.disabled = true;
    }

    try {
      await submitToFormspree(payload);

      showSuccess();

      if (CLEAR_CART_ON_SUCCESS) {
        setCart([]);
        showEmptyState();
      }

      orderForm.reset();
    } catch (err) {
      console.error(err);
      showError(err?.message || "");
    } finally {
      if (checkoutBtn) {
        checkoutBtn.textContent = oldText || "Poruči";
        checkoutBtn.removeAttribute("aria-busy");
        checkoutBtn.disabled = false;
      }
    }
  });

  render();
  renderBadge();

  window.addEventListener("storage", (e) => {
    if (e.key !== STORAGE_KEY) return;
    render();
  });

  window.addEventListener("violet_cart_updated", () => {
    renderBadge();
  });
})();
