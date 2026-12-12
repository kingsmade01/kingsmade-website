/* ==========================================
   KINGSMADE LUXURY STOREFRONT
   Public storefront — D1 product API
   ========================================== */

const CONFIG = {
  instagram: "", // Add official Instagram URL
  facebook: "",  // Add official Facebook URL
  x: ""          // Add official X URL
};

const previewMode = new URLSearchParams(window.location.search).get("preview") === "1";
const categoryPage = document.body.dataset.page === "category";
const requestedCategorySlug = new URLSearchParams(window.location.search).get("slug") || "";
const showAllProducts = new URLSearchParams(window.location.search).get("all") === "1";

const state = {
  products: [],
  categories: [],
  cart: JSON.parse(localStorage.getItem("km_cart") || "[]"),
  category: "All",
  search: "",
  sort: "newest",
  currency: "NGN"
};

const $ = id => document.getElementById(id);

const naira = amount => new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  maximumFractionDigits: 0
}).format(Number(amount) || 0);

function parseOptions(value) {
  if (Array.isArray(value)) return value;
  if (!value) return [];

  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return String(value).split(",").map(x => x.trim()).filter(Boolean);
  }
}

function getImage(product) {
  return product.image_url || "";
}

function categoryOf(product) {
  const category = String(product.category || "").toLowerCase();

  if (/shoe|sneaker|footwear|sandal/.test(category)) return "Footwear";
  if (/watch|bracelet|necklace|ring|cap|belt|bag|accessor/.test(category)) return "Accessories";
  if (/fabric|textile|material/.test(category)) return "Materials";
  if (/women|female|ladies/.test(category)) return "Women";
  if (/children|child|kids/.test(category)) return "Children";
  if (/men|male/.test(category)) return "Men";

  return "Clothing";
}

function normalizeCategory(value) {
  return String(value || "").toLowerCase().trim()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function saveCart() {
  localStorage.setItem("km_cart", JSON.stringify(state.cart));
  renderCart();
}

async function loadProducts() {
  const container = $("products");

  try {
    const response = await fetch("/api/storefront/products", {
      headers: { "Accept": "application/json" }
    });

    if (!response.ok) throw new Error("Product service unavailable");

    const data = await response.json();

    if (!Array.isArray(data.products)) {
      throw new Error("Invalid product response");
    }

    state.products = data.products
      .filter(p => p.is_active === undefined || Number(p.is_active) === 1)
      .map(p => ({
        ...p,
        id: String(p.id),
        price_ngn: Number(p.price_ngn) || 0
      }));

    renderProducts();

  } catch (error) {
    console.error("KINGSMADE product loading:", error);

    container.innerHTML = `
      <div class="loading">
        THE COLLECTION IS TEMPORARILY UNAVAILABLE.
        <br><br>
        PLEASE TRY AGAIN.
        <br><br>
        <button onclick="loadProducts()">RETRY</button>
      </div>
    `;
  }
}

function belongsToCategory(product, category) {
  if (!category) return false;
  if (product.category_id && Number(product.category_id) === Number(category.id)) return true;
  const productCategory = normalizeCategory(product.category);
  const names = [category.slug, category.name].map(normalizeCategory).filter(Boolean);
  return names.some(value => productCategory === value || productCategory.split("-").includes(value));
}

function filteredProducts() {
  let products = [...state.products];

  if (categoryPage && !showAllProducts) {
    const selected = state.categories.find(c => normalizeCategory(c.slug) === normalizeCategory(requestedCategorySlug));
    products = selected ? products.filter(product => belongsToCategory(product, selected)) : [];
  } else if (!categoryPage && state.category !== "All") {
    const filter = normalizeCategory(state.category);
    const selected = state.categories.find(c => normalizeCategory(c.slug) === filter || normalizeCategory(c.name) === filter);
    products = products.filter(product => selected
      ? belongsToCategory(product, selected)
      : normalizeCategory(product.category) === filter || normalizeCategory(categoryOf(product)) === filter
    );
  }

  if (state.search) {
    const term = state.search.toLowerCase();
    products = products.filter(product =>
      [product.name, product.description, product.category]
        .some(value => String(value || "").toLowerCase().includes(term))
    );
  }

  if (state.sort === "low") products.sort((a, b) => a.price_ngn - b.price_ngn);
  else if (state.sort === "high") products.sort((a, b) => b.price_ngn - a.price_ngn);
  else if (state.sort === "az") products.sort((a, b) => a.name.localeCompare(b.name));
  else products.sort((a, b) => Number(b.id) - Number(a.id));

  return products;
}

function renderProducts() {
  const container = $("products");
  if (!container) return;
  let products = filteredProducts();
  if (!categoryPage) products = products.slice(0, 6);

  const resultCount = $("resultCount");
  if (resultCount) resultCount.textContent = products.length + (products.length === 1 ? " PIECE" : " PIECES");
  const emptyState = $("emptyState");
  if (emptyState) {
    emptyState.hidden = products.length !== 0;
    emptyState.textContent = categoryPage
      ? "No pieces in this collection just yet. Please check back soon."
      : "No pieces to show just yet. Please check back soon.";
  }

  if (!products.length) {
    container.innerHTML = "";
    return;
  }

  container.innerHTML = products.map(product => {
    const id = escapeAttr(product.id);
    const image = getImage(product);
    const imageMarkup = image
      ? '<img src="' + escapeAttr(image) + '" alt="" loading="lazy" onerror="this.closest(\\'.product-image\\').classList.add(\\'image-missing\\');this.remove()">'
      : "";
    return '<article class="product-card">' +
      '<button class="product-image ' + (image ? "" : "image-missing") + '" type="button" aria-label="View details: ' + escapeAttr(product.name) + '" onclick="openProduct(\\'' + id + '\\')">' +
        imageMarkup +
      '</button>' +
      '<div class="product-info">' +
        '<span class="product-category">' + escapeHTML(product.category || "KINGSMADE") + '</span>' +
        '<h3>' + escapeHTML(product.name) + '</h3>' +
        '<div class="product-price">' + naira(product.price_ngn) + '</div>' +
        '<div class="product-actions">' +
          '<button type="button" onclick="openProduct(\\'' + id + '\\')">VIEW DETAILS</button>' +
          '<button type="button" onclick="addToCart(\\'' + id + '\\')">ADD TO BAG</button>' +
        '</div>' +
      '</div>' +
    '</article>';
  }).join("");
}

function categoryPageUrl(slug) {
  const params = new URLSearchParams();
  params.set("slug", slug);
  if (previewMode) params.set("preview", "1");
  return "category.html?" + params.toString();
}

function renderCategories() {
  const grid = $("categoryGrid");
  const empty = $("categoryEmpty");
  if (empty) empty.hidden = state.categories.length > 0;

  if (grid) {
    grid.replaceChildren();
    state.categories.forEach(category => {
      const link = document.createElement("a");
      link.className = "category-card";
      link.href = categoryPageUrl(category.slug);
      link.setAttribute("aria-label", "Shop " + category.name + (category.description ? ". " + category.description : ""));

      const cover = document.createElement("div");
      cover.className = "category-cover";
      if (category.cover_image_url) {
        const image = document.createElement("img");
        image.src = category.cover_image_url;
        image.alt = "";
        image.loading = "lazy";
        image.onerror = () => image.remove();
        cover.appendChild(image);
      } else {
        const mark = document.createElement("span");
        mark.className = "category-monogram";
        mark.textContent = "KM";
        cover.appendChild(mark);
      }

      const name = document.createElement("span");
      name.className = "category-name";
      name.textContent = category.name;
      link.append(cover, name);
      grid.appendChild(link);
    });
  }

  const links = $("categoryLinks");
  if (links) {
    links.replaceChildren();
    if (showAllProducts) {
      const all = document.createElement("a");
      all.href = "category.html?all=1" + (previewMode ? "&preview=1" : "");
      all.textContent = "All products";
      all.setAttribute("aria-current", "page");
      links.appendChild(all);
    }
    state.categories.forEach(category => {
      const link = document.createElement("a");
      link.href = categoryPageUrl(category.slug);
      link.textContent = category.name;
      if (normalizeCategory(category.slug) === normalizeCategory(requestedCategorySlug)) link.setAttribute("aria-current", "page");
      links.appendChild(link);
    });
  }
}

function renderCategoryPage() {
  if (!categoryPage) return;
  const category = state.categories.find(c => normalizeCategory(c.slug) === normalizeCategory(requestedCategorySlug));
  const title = $("categoryTitle");
  const description = $("categoryDescription");
  const listing = $("listingHeading");
  const hero = $("categoryHeroImage");

  if (showAllProducts) {
    if (title) title.textContent = "ALL PRODUCTS";
    if (description) description.textContent = "Explore the complete KINGSMADE collection.";
    if (listing) listing.textContent = "THE COLLECTION";
    document.title = "All Products | KINGSMADE";
  } else if (category) {
    if (title) title.textContent = category.name;
    if (description) description.textContent = category.description || "Discover distinctive pieces, crafted with purpose.";
    if (listing) listing.textContent = category.name;
    document.title = category.name + " | KINGSMADE";
  } else {
    if (title) title.textContent = "COLLECTION";
    if (description) description.textContent = "Choose a category to discover the collection.";
    if (listing) listing.textContent = "THE COLLECTION";
    document.title = "Collection | KINGSMADE";
  }

  if (hero) {
    hero.replaceChildren();
    if (category && category.cover_image_url) {
      const image = document.createElement("img");
      image.src = category.cover_image_url;
      image.alt = "";
      image.onerror = () => image.remove();
      hero.appendChild(image);
    }
  }
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function escapeAttr(value) {
  return escapeHTML(value);
}

function addToCart(id, size = "", color = "") {
  const product = state.products.find(p => p.id === String(id));

  if (!product) return;

  const key = `${id}-${size}-${color}`;

  const existing = state.cart.find(item => item.key === key);

  if (existing) {
    existing.quantity++;
  } else {
    state.cart.push({
      key,
      id: product.id,
      name: product.name,
      price: product.price_ngn,
      image: product.image_url || "",
      size,
      color,
      quantity: 1
    });
  }

  saveCart();
  openCart();
}

function changeQuantity(key, amount) {
  const item = state.cart.find(x => x.key === key);
  if (!item) return;

  item.quantity += amount;

  if (item.quantity <= 0) {
    state.cart = state.cart.filter(x => x.key !== key);
  }

  saveCart();
}

function removeFromCart(key) {
  state.cart = state.cart.filter(x => x.key !== key);
  saveCart();
}

function renderCart() {
  const count = state.cart.reduce(
    (total, item) => total + item.quantity, 0
  );

  const subtotal = state.cart.reduce(
    (total, item) => total + item.price * item.quantity, 0
  );

  $("cartCount").textContent = count;
  $("cartSubtotal").textContent = naira(subtotal);

  if (!state.cart.length) {
    $("cartItems").innerHTML = "<p>Your bag is empty.</p>";
    return;
  }

  $("cartItems").innerHTML = state.cart.map(item => `
    <div class="cart-item">

      ${item.image
        ? `<img src="${escapeAttr(item.image)}" alt="">`
        : `<div class="cart-item-placeholder"></div>`
      }

      <div class="cart-item-details">
        <h3>${escapeHTML(item.name)}</h3>
        <p>${naira(item.price)}</p>
        <p>
          ${item.size ? "Size: " + escapeHTML(item.size) : ""}
          ${item.color ? " Colour: " + escapeHTML(item.color) : ""}
        </p>

        <div class="quantity-control">
          <button onclick="changeQuantity('${escapeAttr(item.key)}',-1)">−</button>
          <span>${item.quantity}</span>
          <button onclick="changeQuantity('${escapeAttr(item.key)}',1)">+</button>
          <button class="remove-item"
            onclick="removeFromCart('${escapeAttr(item.key)}')">
            REMOVE
          </button>
        </div>
      </div>

      <strong>${naira(item.price * item.quantity)}</strong>
    </div>
  `).join("");
}

function openCart() {
  $("cartDrawer").classList.add("open");
  $("cartOverlay").classList.add("open");
}

function closeCart() {
  $("cartDrawer").classList.remove("open");
  $("cartOverlay").classList.remove("open");
}

function openProduct(id) {
  const product = state.products.find(p => p.id === String(id));
  if (!product) return;

  const sizes = parseOptions(product.sizes_json);
  const colors = parseOptions(product.colors_json);

  const image = product.image_url
    ? `<img src="${escapeAttr(product.image_url)}" alt="${escapeAttr(product.name)}">`
    : `<div class="product-placeholder">KM</div>`;

  $("modalContent").innerHTML = `
    <div class="modal-product-layout">

      <div>${image}</div>

      <div>
        <span class="product-category">
          ${escapeHTML(product.category || "KINGSMADE")}
        </span>

        <h2>${escapeHTML(product.name)}</h2>

        <strong>${naira(product.price_ngn)}</strong>

        <p>${escapeHTML(product.description || "Discover this KINGSMADE piece.")}</p>

        ${sizes.length ? `
          <label for="productSize">SELECT SIZE</label>
          <select id="productSize">
            <option value="">Choose size</option>
            ${sizes.map(s => `<option value="${escapeAttr(s)}">${escapeHTML(s)}</option>`).join("")}
          </select>
        ` : ""}

        ${colors.length ? `
          <label for="productColor">SELECT COLOUR</label>
          <select id="productColor">
            <option value="">Choose colour</option>
            ${colors.map(c => `<option value="${escapeAttr(c)}">${escapeHTML(c)}</option>`).join("")}
          </select>
        ` : ""}

        <button id="modalAdd">ADD TO BAG</button>
      </div>

    </div>
  `;

  $("productModal").classList.add("open");

  $("modalAdd").onclick = () => {
    const size = $("productSize")?.value || "";
    const color = $("productColor")?.value || "";

    if (sizes.length && !size) {
      alert("Please select a size.");
      return;
    }

    if (colors.length && !color) {
      alert("Please select a colour.");
      return;
    }

    closeProduct();
    addToCart(product.id, size, color);
  };
}

function closeProduct() {
  $("productModal").classList.remove("open");
}

function setCategory(category) {
  state.category = category;

  document.querySelectorAll(".filter").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.filter === category
    );
  });

  renderProducts();
}

function initializeSocialLinks(customLinks) {
  const container = document.querySelector(".social-links");
  if (!container) return;
  container.replaceChildren();
  if (!Array.isArray(customLinks) || !customLinks.length) {
    container.hidden = true;
    return;
  }

  const iconPaths = {
    instagram: '<rect x="3" y="3" width="18" height="18" rx="5"></rect><circle cx="12" cy="12" r="4"></circle><circle cx="18" cy="6" r="1" fill="currentColor" stroke="none"></circle>',
    facebook: '<path d="M14 8h3V4h-3a5 5 0 0 0-5 5v3H6v4h3v4h4v-4h3l1-4h-4V9a1 1 0 0 1 1-1Z"></path>',
    x: '<path d="M4 4l16 16M20 4 4 20"></path>',
    tiktok: '<path d="M14 4v10.5a4.5 4.5 0 1 1-4-4.47"></path><path d="M14 4c.5 3 2.4 4.9 5.5 5.2"></path>',
    youtube: '<rect x="3" y="5" width="18" height="14" rx="4"></rect><path d="m10 9 5 3-5 3z" fill="currentColor" stroke="none"></path>',
    whatsapp: '<path d="M20 11.5a8 8 0 0 1-11.8 7L4 20l1.5-4.1A8 8 0 1 1 20 11.5Z"></path><path d="M9 9c.6 2 2 3.4 4 4"></path>'
  };
  customLinks.forEach(link => {
    if (!link || !link.url) return;
    const platform = String(link.icon_key || link.platform || "").toLowerCase().replace(/[^a-z]/g, "");
    const key = platform.includes("instagram") ? "instagram"
      : platform.includes("facebook") ? "facebook"
      : platform === "x" || platform.includes("twitter") ? "x"
      : platform.includes("tiktok") ? "tiktok"
      : platform.includes("youtube") ? "youtube"
      : platform.includes("whatsapp") ? "whatsapp" : "";
    const anchor = document.createElement("a");
    anchor.className = "social-icon";
    anchor.href = link.url;
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
    anchor.setAttribute("aria-label", link.label || link.platform || "KINGSMADE social media");
    anchor.title = link.label || link.platform || "KINGSMADE";
    if (key) anchor.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + iconPaths[key] + '</svg>';
    else anchor.textContent = (link.label || link.platform || "↗").slice(0, 2).toUpperCase();
    container.appendChild(anchor);
  });
  container.hidden = container.children.length === 0;
}

function renderManagedHero(slides) {
  const hero = document.querySelector(".hero");
  if (!hero || !Array.isArray(slides) || !slides.length) return;
  const active = slides.filter(slide => slide && (slide.image_url || slide.video_url));
  if (!active.length) return;

  const dots = hero.querySelector(".managed-hero-dots");
  let current = 0;
  const show = index => {
    current = (index + active.length) % active.length;
    const slide = active[current];
    const image = hero.querySelector(".hero-image");
    const previousVideo = hero.querySelector(".managed-hero-video");
    if (previousVideo) previousVideo.remove();

    const overlay = hero.querySelector(".hero-overlay");
    if (overlay) overlay.style.opacity = String(Math.max(0, Math.min(1, Number(slide.overlay_opacity ?? 0.68))));

    if (slide.video_url) {
      const video = document.createElement("video");
      video.className = "managed-hero-video";
      video.src = slide.video_url;
      video.autoplay = slide.video_autoplay !== 0;
      video.muted = true;
      video.loop = slide.video_loop !== 0;
      video.playsInline = true;
      video.setAttribute("aria-hidden", "true");
      video.style.objectFit = "cover";
      video.style.objectPosition = slide.media_position || "center center";
      hero.insertBefore(video, overlay);
      if (image) image.style.display = "none";
      video.play().catch(() => {});
    } else if (image) {
      const mobile = window.matchMedia("(max-width: 700px)").matches;
      const url = mobile && slide.mobile_image_url ? slide.mobile_image_url : slide.image_url;
      image.style.display = "block";
      image.style.backgroundImage = "url(" + JSON.stringify(url) + ")";
      image.style.backgroundPosition = slide.media_position || "center center";
    }

    const copy = hero.querySelector(".hero-copy");
    if (copy) {
      const set = (selector, value) => {
        const element = copy.querySelector(selector);
        if (element) element.textContent = value || "";
      };
      set(".hero-overline", slide.subtitle || "");
      set("h1", slide.title || "KINGSMADE");
      set(".hero-slogan", slide.body_text || "");
      set(".hero-description", "");
      const button = copy.querySelector(".hero-button");
      if (button) {
        button.textContent = slide.button_text || "SHOP THE COLLECTION";
        button.href = slide.button_url || "#categories";
      }
    }
    if (dots) Array.from(dots.children).forEach((dot, dotIndex) =>
      dot.setAttribute("aria-current", dotIndex === current ? "true" : "false")
    );
  };

  show(0);
  if (dots) {
    dots.replaceChildren();
    active.forEach((slide, index) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.setAttribute("aria-label", "Show hero slide " + (index + 1));
      dot.setAttribute("aria-current", index === 0 ? "true" : "false");
      dot.addEventListener("click", () => show(index));
      dots.appendChild(dot);
    });
    dots.hidden = active.length < 2;
  }
  if (active.length > 1) setInterval(() => show(current + 1), 3000);
}

const CONTENT_BINDINGS = {
  "header.wordmark": [".wordmark, .footer-logo", "title"],
  "home.categories.eyebrow": [".category-heading .eyebrow", "title"],
  "home.categories.heading": [".category-heading h2", "title"],
  "home.featured.eyebrow": [".collection-heading .eyebrow", "title"],
  "home.featured.heading": [".collection-heading h2", "title"],
  "home.search.placeholder": ["#productSearch", "placeholder"],
  "home.about.eyebrow": [".brand-banner .eyebrow", "title"],
  "home.about.heading": [".brand-banner h2", "title"],
  "home.about.body": [".brand-banner-content > p:not(.eyebrow)", "body_text"],
  "home.about.image": [".brand-banner-image", "background_image"],
  "home.about.button": [".brand-banner .light-button", "body_text"],
  "footer.tagline": [".footer-brand > p:first-of-type", "body_text"],
  "footer.note": [".footer-note", "body_text"],
  "footer.explore.heading": [".footer-main > div:nth-child(2) h3", "title"],
  "footer.explore.collection": [".footer-main > div:nth-child(2) a:nth-of-type(1)", "body_text"],
  "footer.explore.featured": [".footer-main > div:nth-child(2) a:nth-of-type(2)", "body_text"],
  "footer.explore.about": [".footer-main > div:nth-child(2) a:nth-of-type(3)", "body_text"],
  "footer.contact.heading": [".footer-main > div:nth-child(3) h3", "title"],
  "footer.contact.email": [".footer-main > div:nth-child(3) a:nth-of-type(1)", "body_text"],
  "footer.contact.about": [".footer-main > div:nth-child(3) a:nth-of-type(2)", "body_text"],
  "footer.follow.heading": [".footer-social h3", "title"],
  "footer.follow.body": [".footer-social > p", "body_text"],
  "footer.copyright": [".footer-bottom > span:first-child", "body_text"]
};

function renderManagedContent(blocks) {
  if (!Array.isArray(blocks)) return;
  blocks.forEach(block => {
    const binding = CONTENT_BINDINGS[block.block_key];
    if (!binding) return;
    const value = String(block[binding[1]] || "").trim();
    document.querySelectorAll(binding[0]).forEach(element => {
      if (binding[1] === "placeholder") {
        if (value) element.setAttribute("placeholder", value);
      } else if (binding[1] === "background_image") {
        let settings = {};
        try { settings = JSON.parse(block.settings_json || "{}"); } catch {}
        const url = String(settings.image_url || "").trim();
        if (url) element.style.backgroundImage = "url(" + JSON.stringify(url) + ")";
      } else if (value) element.textContent = value;
    });
  });
}

function applyManagedSettings(settings) {
  if (!Array.isArray(settings)) return;
  const values = new Map(settings.map(item => [item.setting_key, item.setting_value]));
  const root = document.documentElement;
  const colorPattern = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
  [
    ["appearance.primary", "--navy"],
    ["appearance.primary", "--navy-deep"],
    ["appearance.accent", "--gold"],
    ["appearance.surface", "--cream"],
    ["appearance.surface", "--ivory"]
  ].forEach(([key, property]) => {
    const value = String(values.get(key) || "").trim();
    if (colorPattern.test(value)) root.style.setProperty(property, value);
  });
  const textColor = String(values.get("appearance.text") || "").trim();
  if (colorPattern.test(textColor)) document.body.style.color = textColor;
  const heading = String(values.get("appearance.heading_font") || "").replace(/[^a-z0-9 ,-]/gi, "").trim().slice(0, 80);
  const body = String(values.get("appearance.body_font") || "").replace(/[^a-z0-9 ,-]/gi, "").trim().slice(0, 80);
  if (heading) root.style.setProperty("--serif", '"' + heading + '", Georgia, serif');
  if (body) root.style.setProperty("--sans", '"' + body + '", Arial, sans-serif');
}

function showPreviewBanner() {
  const banner = document.createElement("div");
  banner.setAttribute("role", "status");
  banner.textContent = "PREVIEW MODE — DRAFT CHANGES ARE NOT PUBLISHED";
  banner.style.cssText = "position:relative;z-index:25;padding:10px 16px;text-align:center;background:#c8ad78;color:#171715;font:600 11px/1.4 system-ui;letter-spacing:1.2px";
  document.body.prepend(banner);
}

function showPreviewError() {
  const main = document.querySelector("main");
  const footer = document.querySelector(".footer");
  if (main) main.hidden = true;
  if (footer) footer.hidden = true;
  const message = document.createElement("div");
  message.setAttribute("role", "alert");
  message.textContent = "Preview unavailable. Sign in to the admin dashboard and open the preview again.";
  message.style.cssText = "margin:48px auto;max-width:640px;padding:28px;text-align:center;background:#f5f1e9;color:#171715;font:16px/1.6 system-ui";
  document.body.appendChild(message);
}

async function initializeCmsStorefront(){
  if (previewMode) showPreviewBanner();
  try{
    const endpoint=previewMode?"/api/cms/preview":"/api/storefront";
    const response=await fetch(endpoint,{headers:{"Accept":"application/json"},credentials:"same-origin"});
    if(!response.ok){
      if(previewMode)showPreviewError();
      return;
    }
    const data=await response.json();
    state.categories=Array.isArray(data.categories)?data.categories:[];
    renderManagedHero(data.heroes||[]);
    renderManagedContent(data.content||[]);
    applyManagedSettings(data.settings||[]);
    initializeSocialLinks(data.socials||[]);
    renderCategories();
    renderCategoryPage();
    renderProducts();
  }catch(error){
    console.warn("KINGSMADE managed content unavailable.",error);
    if(previewMode)showPreviewError();
    else initializeSocialLinks();
  }
}

/* EVENT LISTENERS */

$("cartOpen").addEventListener("click", openCart);
$("cartClose").addEventListener("click", closeCart);
$("cartOverlay").addEventListener("click", closeCart);

$("modalClose").addEventListener("click", closeProduct);

$("productModal").addEventListener("click", event => {
  if (event.target === $("productModal")) closeProduct();
});

$("filterToggle")?.addEventListener("click", () => {
  $("filterPanel")?.classList.toggle("filters-hidden");
});

$("mobileMenu").addEventListener("click", () => {
  const open = $("mobileNav").classList.toggle("open");
  $("mobileMenu").setAttribute("aria-expanded", String(open));
  $("mobileMenu").setAttribute("aria-label", open ? "Close menu" : "Open menu");
});

$("mobileNav").querySelectorAll("a").forEach(link => {
  link.addEventListener("click", () => {
    $("mobileNav").classList.remove("open");
    $("mobileMenu").setAttribute("aria-expanded", "false");
    $("mobileMenu").setAttribute("aria-label", "Open menu");
  });
});

document.querySelectorAll(".filter").forEach(button => {
  button.addEventListener("click", () => {
    setCategory(button.dataset.filter);
  });
});

document.querySelectorAll("[data-category-link]").forEach(link => {
  link.addEventListener("click", () => {
    const label = normalizeCategory(link.dataset.categoryLink);
    const configured = state.categories.find(category =>
      normalizeCategory(category.name) === label || normalizeCategory(category.slug) === label
    );
    setCategory(configured ? configured.slug : link.dataset.categoryLink);
  });
});

$("productSearch").addEventListener("input", event => {
  state.search = event.target.value.trim();
  renderProducts();
});

$("searchToggle").addEventListener("click", () => {
  $("productSearch").focus();
  $("collection").scrollIntoView({ behavior: "smooth" });
});

$("sortProducts").addEventListener("change", event => {
  state.sort = event.target.value;
  renderProducts();
});

$("currencySelect")?.addEventListener("change", event => {
  if (event.target.value !== "NGN") {
    alert("Currency conversion will be enabled after connecting a live exchange-rate service. Prices currently display in Nigerian Naira.");
    event.target.value = "NGN";
  }
});

$("checkoutButton").addEventListener("click", () => {
  if (!state.cart.length) {
    alert("Your shopping bag is empty.");
    return;
  }

  alert(
    "KINGSMADE checkout is not yet connected to Paystack. Your bag is saved. No payment has been taken."
  );
});

/* INITIALIZE */

const year = $("copyrightYear");
if (year) year.textContent = new Date().getFullYear();
initializeCmsStorefront();
renderCart();
loadProducts();
