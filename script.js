(function () {
  /* HERO SLIDER */
  const slides = Array.from(document.querySelectorAll(".hero .hero-bg"));
  if (slides.length >= 2) {
    let index = 0;
    const intervalMs = 4500;
    const activeClass = "is-active";

    slides.forEach((img, i) => img.classList.toggle(activeClass, i === index));

    slides.forEach((img) => {
      const src = img.getAttribute("src");
      if (!src) return;
      const preload = new Image();
      preload.src = src;
    });

    setInterval(() => {
      const prev = index;
      index = (index + 1) % slides.length;
      slides[prev].classList.remove(activeClass);
      slides[index].classList.add(activeClass);
    }, intervalMs);
  }

  /* REVEAL ON SCROLL */
  const sections = Array.from(document.querySelectorAll(".reveal-on-scroll"));
  if (sections.length) {
    if (!("IntersectionObserver" in window)) {
      sections.forEach((s) => s.classList.add("is-visible"));
    } else {
      const io = new IntersectionObserver(
        (entries, observer) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          });
        },
        { root: null, threshold: 0.16, rootMargin: "0px 0px -10% 0px" },
      );

      sections.forEach((s) => io.observe(s));
    }
  }

  /* CART BADGE */
  (function () {
    const STORAGE_KEY = "violet_cart";
    const badge = document.querySelector("[data-cart-badge]");
    if (!badge) return;

    function getCart() {
      try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      } catch {
        return [];
      }
    }

    // broj ARTIKALA (stavki), ne zbir qty
    function computeCount(items) {
      return Array.isArray(items) ? items.length : 0;
    }

    function renderBadge() {
      const count = computeCount(getCart());
      badge.textContent = String(count);
      badge.hidden = count <= 0;
    }

    renderBadge();

    window.addEventListener("violet_cart_updated", renderBadge);

    window.addEventListener("storage", (e) => {
      if (e.key !== STORAGE_KEY) return;
      renderBadge();
    });
  })();

  /* =========================================================
     KONTAKT FORMA (AJAX) — Formspree endpoint
     ========================================================= */
  const CONTACT_ENDPOINT = "https://formspree.io/f/mqeyedzo";

  const contactForm = document.getElementById("contactForm");
  const contactOk = document.getElementById("contactOk");
  const contactErr = document.getElementById("contactErr");

  function showContactOk() {
    if (contactErr) contactErr.style.display = "none";
    if (contactOk) contactOk.style.display = "block";
    window.setTimeout(() => {
      if (contactOk) contactOk.style.display = "none";
    }, 4500);
  }

  function showContactErr(msg) {
    if (contactOk) contactOk.style.display = "none";
    if (contactErr) {
      contactErr.textContent = msg || "Greška pri slanju. Pokušaj ponovo.";
      contactErr.style.display = "block";
    }
    window.setTimeout(() => {
      if (contactErr) contactErr.style.display = "none";
    }, 6500);
  }

  async function postJson(url, payload) {
    const res = await fetch(url, {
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

  contactForm?.addEventListener("submit", async (e) => {
    e.preventDefault();

    if (!contactForm.checkValidity()) {
      contactForm.reportValidity();
      return;
    }

    const fd = new FormData(contactForm);
    const payload = {
      _subject: "Nova poruka - Kontakt (Violet)",
      fullName: String(fd.get("fullName") || "").trim(),
      address: String(fd.get("address") || "").trim(),
      phone: String(fd.get("phone") || "").trim(),
      message: String(fd.get("message") || "").trim(),
      page: window.location.href,
      sent_at: new Date().toISOString(),
    };

    try {
      await postJson(CONTACT_ENDPOINT, payload);
      showContactOk();
      contactForm.reset();
    } catch (err) {
      console.error(err);
      showContactErr(err?.message || "");
    }
  });
})();
