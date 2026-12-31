/* --------------------------------------------------------------------------
   Atelier Digital Wardrobe — Restored Original App + Enhancements:
   1. 360° rotating display mannequin inside the original Home preview card
   2. Smooth global 3D cursor-proximity tilt & sliding feel
   3. Intent-aware hover-to-open navigation (3D lift + dwell fill, no accidental triggers)
   4. Touchscreen slide-to-select navigation (plus normal tap & keyboard support)
   Preserves existing localStorage key ("atelier-digital-wardrobe-v1") & all features
   -------------------------------------------------------------------------- */

(function () {
  "use strict";

  const STORAGE_KEY = "atelier-digital-wardrobe-v1";
  const IDB_NAME = "atelier-digital-wardrobe-db";
  const IDB_STORE = "kv";
  let idbInstance = null;
  let idbAvailable = typeof indexedDB !== "undefined";
  const CATEGORIES = ["Tops", "Bottoms", "Outerwear", "Shoes", "Accessories"];
  const MANNEQUIN_SLOTS = [
    { category: "Tops", label: "Top", overlayId: "overlay-top" },
    { category: "Bottoms", label: "Bottom", overlayId: "overlay-bottom" },
    { category: "Shoes", label: "Shoes", overlayId: "overlay-shoes" },
  ];
  const ROUTES = ["home", "outfit-board", "wardrobe", "suggestions"];

  const STYLE_OPTIONS = {
    Tops: [
      { value: "shirt", label: "Button-Down Shirt" },
      { value: "tee", label: "T-Shirt" },
      { value: "sweater", label: "Knit Sweater" },
    ],
    Bottoms: [
      { value: "trousers", label: "Trousers / Jeans" },
      { value: "skirt", label: "Skirt" },
      { value: "shorts", label: "Shorts" },
    ],
    Outerwear: [
      { value: "blazer", label: "Blazer / Jacket" },
      { value: "coat", label: "Long Coat" },
    ],
    Shoes: [
      { value: "sneakers", label: "Sneakers" },
      { value: "loafers", label: "Loafers / Boots" },
    ],
    Accessories: [
      { value: "bag", label: "Tote / Bag" },
      { value: "scarf", label: "Scarf" },
      { value: "sunglasses", label: "Sunglasses" },
    ],
  };

  const DEFAULT_ITEMS = [
    {
      id: "item-1",
      name: "Ivory Linen Shirt",
      category: "Tops",
      style: "shirt",
      colorName: "Ivory",
      colorHex: "#f2ece1",
      season: "Spring",
      occasion: "Smart Casual",
      notes: "Breathable relaxed fit",
      image: "",
    },
    {
      id: "item-2",
      name: "Heather Crewneck Tee",
      category: "Tops",
      style: "tee",
      colorName: "Stone Gray",
      colorHex: "#c9c6bf",
      season: "All-Season",
      occasion: "Casual",
      notes: "Heavyweight cotton jersey",
      image: "",
    },
    {
      id: "item-3",
      name: "Forest Knit Sweater",
      category: "Tops",
      style: "sweater",
      colorName: "Forest",
      colorHex: "#465e4c",
      season: "Autumn",
      occasion: "Smart Casual",
      notes: "Soft merino wool",
      image: "",
    },
    {
      id: "item-4",
      name: "Indigo Straight Jeans",
      category: "Bottoms",
      style: "trousers",
      colorName: "Deep Indigo",
      colorHex: "#36465d",
      season: "All-Season",
      occasion: "Casual",
      notes: "Classic mid-rise cut",
      image: "",
    },
    {
      id: "item-5",
      name: "Tailored Sand Chinos",
      category: "Bottoms",
      style: "trousers",
      colorName: "Sand",
      colorHex: "#c8b397",
      season: "Spring",
      occasion: "Work",
      notes: "Tapered ankle length",
      image: "",
    },
    {
      id: "item-6",
      name: "Charcoal Wool Trousers",
      category: "Bottoms",
      style: "trousers",
      colorName: "Charcoal",
      colorHex: "#3b3a38",
      season: "Winter",
      occasion: "Formal",
      notes: "Pleated drape",
      image: "",
    },
    {
      id: "item-7",
      name: "Camel Trench Coat",
      category: "Outerwear",
      style: "coat",
      colorName: "Camel",
      colorHex: "#b08963",
      season: "Autumn",
      occasion: "Work",
      notes: "Belted water-repellent shell",
      image: "",
    },
    {
      id: "item-8",
      name: "Espresso Blazer",
      category: "Outerwear",
      style: "blazer",
      colorName: "Espresso",
      colorHex: "#544137",
      season: "All-Season",
      occasion: "Smart Casual",
      notes: "Unstructured linen blend",
      image: "",
    },
    {
      id: "item-9",
      name: "Chalk Minimal Sneakers",
      category: "Shoes",
      style: "sneakers",
      colorName: "Chalk White",
      colorHex: "#edeae4",
      season: "All-Season",
      occasion: "Casual",
      notes: "Low-profile leather",
      image: "",
    },
    {
      id: "item-10",
      name: "Cognac Leather Loafers",
      category: "Shoes",
      style: "loafers",
      colorName: "Cognac",
      colorHex: "#8c5634",
      season: "All-Season",
      occasion: "Work",
      notes: "Penny loafer silhouette",
      image: "",
    },
    {
      id: "item-11",
      name: "Canvas Market Tote",
      category: "Accessories",
      style: "bag",
      colorName: "Oatmeal",
      colorHex: "#ddd0bc",
      season: "Summer",
      occasion: "Casual",
      notes: "Fits laptop and essentials",
      image: "",
    },
    {
      id: "item-12",
      name: "Tortoise Sunglasses",
      category: "Accessories",
      style: "sunglasses",
      colorName: "Amber Tortoise",
      colorHex: "#6f4a2d",
      season: "Summer",
      occasion: "Smart Casual",
      notes: "UV-protective tinted lenses",
      image: "",
    },
  ];

  const DEFAULT_OUTFITS = [
    {
      id: "outfit-1",
      name: "Everyday Linen & Denim",
      slots: {
        Tops: "item-1",
        Bottoms: "item-4",
        Outerwear: "item-8",
        Shoes: "item-9",
        Accessories: "item-12",
      },
    },
  ];

  /* ------------------------------------------------------------------------
     State & Persistence (IndexedDB with safe read-only localStorage migration)
     ------------------------------------------------------------------------ */
  const authState = {
    user: null,
    session: null,
    turnstileToken: "",
    turnstileWidgetId: null,
    turnstileScriptPromise: null,
    authBusy: false,
    cloudLoading: false,
    cloudError: "",
    cloudLoadedUserId: null,
    signedUrlCache: new Map(),
    browserBackup: { items: [], outfits: [] },
    browserHasSavedCopy: false,
    saveBusy: false,
  };

  let state = { items: DEFAULT_ITEMS.slice(), outfits: DEFAULT_OUTFITS.slice() };
  const ui = {
    route: "home",
    wardrobeCategory: "All",
    wardrobeSeason: "All",
    wardrobeSearch: "",
    activeBoardSlot: "Tops",
    boardSelection: {
      Tops: null,
      Bottoms: null,
      Outerwear: null,
      Shoes: null,
      Accessories: null,
    },
    mannequinPreview: {
      Tops: null,
      Bottoms: null,
      Shoes: null,
    },
    suggestionOccasion: "All",
    suggestionSeason: "All",
    suggestionSeed: 0,
    suggestionPageSize: 8,
    suggestionVisibleCount: 8,
    suggestionShownKeys: new Set(),
    suggestionCurrentBatch: [],
    suggestionCurrentKeySet: "",
    editingItemId: null,
    uploadedImageData: "",
    cameraStream: null,
    capturedImageData: "",
    toastTimer: null,
    lastFlyDirection: 1,
  };

  function openWardrobeDb() {
    if (!idbAvailable) return Promise.resolve(null);
    if (idbInstance) return Promise.resolve(idbInstance);
    return new Promise((resolve, reject) => {
      try {
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE);
          }
        };
        req.onsuccess = () => {
          idbInstance = req.result;
          resolve(idbInstance);
        };
        req.onerror = () => reject(req.error || new Error("IndexedDB open failed"));
      } catch (err) {
        reject(err);
      }
    });
  }

  function idbGet(key) {
    return openWardrobeDb().then(
      (db) =>
        new Promise((resolve, reject) => {
          if (!db) {
            resolve(null);
            return;
          }
          const tx = db.transaction(IDB_STORE, "readonly");
          const req = tx.objectStore(IDB_STORE).get(key);
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => reject(req.error);
        })
    );
  }

  function idbPut(key, value) {
    return openWardrobeDb().then(
      (db) =>
        new Promise((resolve, reject) => {
          if (!db) {
            reject(new Error("IndexedDB unavailable"));
            return;
          }
          const tx = db.transaction(IDB_STORE, "readwrite");
          tx.objectStore(IDB_STORE).put(value, key);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => reject(tx.error || new Error("IndexedDB write failed"));
        })
    );
  }

  function loadLegacyLocalState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.items) && Array.isArray(parsed.outfits)) {
          return parsed;
        }
      }
    } catch (_err) {
      // Ignore unreadable legacy storage
    }
    return null;
  }

  async function hydrateStateFromIndexedDb() {
    try {
      const stored = await idbGet(STORAGE_KEY);
      if (stored && Array.isArray(stored.items) && Array.isArray(stored.outfits)) {
        state = { items: stored.items, outfits: stored.outfits };
        authState.browserBackup = {
          items: stored.items.map((item) => ({ ...item })),
          outfits: stored.outfits.map((outfit) => ({ ...outfit, slots: { ...(outfit.slots || {}) } })),
        };
        authState.browserHasSavedCopy = stored.items.length > 0 || stored.outfits.length > 0;
        return;
      }
      const legacy = loadLegacyLocalState();
      if (legacy) {
        state = { items: legacy.items, outfits: legacy.outfits };
        authState.browserBackup = {
          items: legacy.items.map((item) => ({ ...item })),
          outfits: legacy.outfits.map((outfit) => ({ ...outfit, slots: { ...(outfit.slots || {}) } })),
        };
        authState.browserHasSavedCopy = legacy.items.length > 0 || legacy.outfits.length > 0;
        await idbPut(STORAGE_KEY, { items: state.items, outfits: state.outfits });
        return;
      }
      state = { items: DEFAULT_ITEMS.slice(), outfits: DEFAULT_OUTFITS.slice() };
      authState.browserBackup = { items: [], outfits: [] };
      authState.browserHasSavedCopy = false;
      await idbPut(STORAGE_KEY, { items: state.items, outfits: state.outfits });
    } catch (_err) {
      idbAvailable = false;
      const legacy = loadLegacyLocalState();
      if (legacy) {
        state = { items: legacy.items, outfits: legacy.outfits };
        authState.browserBackup = {
          items: legacy.items.map((item) => ({ ...item })),
          outfits: legacy.outfits.map((outfit) => ({ ...outfit, slots: { ...(outfit.slots || {}) } })),
        };
        authState.browserHasSavedCopy = legacy.items.length > 0 || legacy.outfits.length > 0;
      } else {
        state = { items: DEFAULT_ITEMS.slice(), outfits: DEFAULT_OUTFITS.slice() };
        authState.browserBackup = { items: [], outfits: [] };
        authState.browserHasSavedCopy = false;
      }
    }
  }

  function idbDelete(key) {
    return openWardrobeDb().then(
      (db) =>
        new Promise((resolve, reject) => {
          if (!db) {
            resolve(false);
            return;
          }
          const tx = db.transaction(IDB_STORE, "readwrite");
          tx.objectStore(IDB_STORE).delete(key);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => reject(tx.error || new Error("IndexedDB delete failed"));
        })
    );
  }

  function saveState() {
    const snapshot = {
      items: state.items.map((item) => ({ ...item })),
      outfits: state.outfits.map((outfit) => ({
        ...outfit,
        slots: { ...(outfit.slots || {}) },
      })),
    };
    if (idbAvailable) {
      idbPut(STORAGE_KEY, snapshot).catch(() => {
        showToast("Could not save to browser storage (IndexedDB).");
      });
      return true;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
      return true;
    } catch (_err) {
      showToast("Storage full — try a smaller photo or remove unused items.");
      return false;
    }
  }

  function getItemById(id) {
    return state.items.find((item) => item.id === id) || null;
  }

  function uid(prefix) {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  }

  function mapToMannequinSlot(category) {
    if (category === "Tops" || category === "Outerwear") return "Tops";
    if (category === "Bottoms") return "Bottoms";
    if (category === "Shoes") return "Shoes";
    return null;
  }

  /* ------------------------------------------------------------------------
     Helpers
     ------------------------------------------------------------------------ */
  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function escapeAttr(str) {
    return escapeHtml(str);
  }

  function showToast(message) {
    const el = document.getElementById("toast");
    el.textContent = message;
    el.hidden = false;
    clearTimeout(ui.toastTimer);
    ui.toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 2800);
  }

  const MAX_CLOTHING_ITEMS = 100;
  const MAX_SAVED_OUTFITS = 50;
  const MAX_PHOTO_SIDE = 1280;
  const MAX_PHOTO_BYTES = 300 * 1024;
  const ALLOWED_IMAGE_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
  const ALLOWED_IMAGE_EXT_RE = /\.(jpe?g|png|webp)$/i;
  const RATE_LIMIT_UPLOADS_PER_MIN = 20;
  const RATE_LIMIT_SAVES_PER_MIN = 20;
  const RATE_LIMIT_WINDOW_MS = 60 * 1000;

  function estimateDataUrlBytes(dataUrl) {
    const idx = String(dataUrl || "").indexOf(",");
    if (idx === -1) return 0;
    const b64 = dataUrl.slice(idx + 1);
    const pad = b64.endsWith("==") ? 2 : b64.endsWith("=") ? 1 : 0;
    return Math.max(0, Math.floor((b64.length * 3) / 4) - pad);
  }

  function isAllowedImageFile(file) {
    if (!file) return false;
    const rawType = String(file.type || "").toLowerCase();
    const normType = rawType === "image/jpg" ? "image/jpeg" : rawType;
    if (normType) return ALLOWED_IMAGE_MIMES.has(normType);
    return ALLOWED_IMAGE_EXT_RE.test(String(file.name || ""));
  }

  function compressCanvasToLimit(canvas, preferredMime = "image/jpeg") {
    const ctx = canvas.getContext("2d");
    const tryEncode = (c, mime, quality) => {
      try {
        return mime === "image/png" ? c.toDataURL("image/png") : c.toDataURL(mime, quality);
      } catch (_err) {
        return c.toDataURL("image/jpeg", quality);
      }
    };

    // Keep PNG only if it already fits under ~300KB
    if (preferredMime === "image/png") {
      const pngUrl = tryEncode(canvas, "image/png", 1);
      if (estimateDataUrlBytes(pngUrl) <= MAX_PHOTO_BYTES) return pngUrl;
    }

    let workCanvas = canvas;
    const mimeToUse = preferredMime === "image/webp" ? "image/webp" : "image/jpeg";
    const qualities = [0.84, 0.72, 0.6, 0.48, 0.38];

    for (let scalePass = 0; scalePass < 3; scalePass++) {
      for (const q of qualities) {
        let out = tryEncode(workCanvas, mimeToUse, q);
        if (mimeToUse === "image/webp" && !out.startsWith("data:image/webp")) {
          out = tryEncode(workCanvas, "image/jpeg", q);
        }
        if (estimateDataUrlBytes(out) <= MAX_PHOTO_BYTES) return out;
      }
      // Step dimensions down gently if still above ~300KB
      const nextW = Math.max(320, Math.round(workCanvas.width * 0.78));
      const nextH = Math.max(320, Math.round(workCanvas.height * 0.78));
      if (nextW === workCanvas.width && nextH === workCanvas.height) break;
      const smaller = document.createElement("canvas");
      smaller.width = nextW;
      smaller.height = nextH;
      smaller.getContext("2d").drawImage(workCanvas, 0, 0, nextW, nextH);
      workCanvas = smaller;
    }

    const fallback = tryEncode(workCanvas, "image/jpeg", 0.35);
    return ctx ? fallback : fallback;
  }

  function compressDataUrl(dataUrl, callback, onError, preferredMime = "image/jpeg") {
    const img = new Image();
    img.onload = () => {
      let { width, height } = img;
      if (width > MAX_PHOTO_SIDE || height > MAX_PHOTO_SIDE) {
        const scale = MAX_PHOTO_SIDE / Math.max(width, height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      canvas.getContext("2d").drawImage(img, 0, 0, width, height);
      callback(compressCanvasToLimit(canvas, preferredMime));
    };
    img.onerror = () => onError && onError();
    img.src = dataUrl;
  }

  function getRateLimitKey(kind) {
    const uidPart = authState && authState.user ? authState.user.id : "local";
    return `closet-orbit-rl:${uidPart}:${kind}`;
  }

  function checkRateLimit(kind, maxCount) {
    const now = Date.now();
    let stamps = [];
    try {
      const raw = localStorage.getItem(getRateLimitKey(kind));
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) stamps = parsed.filter((t) => typeof t === "number" && now - t < RATE_LIMIT_WINDOW_MS);
      }
    } catch (_err) {
      stamps = [];
    }
    if (stamps.length >= maxCount) {
      const oldest = Math.min(...stamps);
      const waitSec = Math.max(1, Math.ceil((RATE_LIMIT_WINDOW_MS - (now - oldest)) / 1000));
      return { allowed: false, waitSec };
    }
    return { allowed: true, waitSec: 0, stamps };
  }

  function recordRateLimit(kind) {
    const now = Date.now();
    const key = getRateLimitKey(kind);
    let stamps = [];
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) stamps = parsed.filter((t) => typeof t === "number" && now - t < RATE_LIMIT_WINDOW_MS);
      }
      stamps.push(now);
      localStorage.setItem(key, JSON.stringify(stamps));
    } catch (_err) {
      // ignore storage write failures
    }
  }

  function enforceRateLimitOrToast(kind, maxCount, label) {
    const check = checkRateLimit(kind, maxCount);
    if (!check.allowed) {
      const msg = `Slow down — max ${maxCount} ${label} per minute. Please wait ${check.waitSec}s and try again.`;
      showToast(msg);
      return { ok: false, message: msg };
    }
    return { ok: true, message: "" };
  }

  function checkClothingItemLimit() {
    if (state.items.length >= MAX_CLOTHING_ITEMS) {
      const msg = `Limit reached: you can save up to ${MAX_CLOTHING_ITEMS} clothing items per account. Delete an item to add a new one.`;
      showToast(msg);
      return { ok: false, message: msg };
    }
    return { ok: true, message: "" };
  }

  function checkOutfitLimit() {
    if (state.outfits.length >= MAX_SAVED_OUTFITS) {
      const msg = `Limit reached: you can save up to ${MAX_SAVED_OUTFITS} outfits per account. Delete an outfit to save a new one.`;
      showToast(msg);
      return { ok: false, message: msg };
    }
    return { ok: true, message: "" };
  }

  /* ------------------------------------------------------------------------
     Inline SVG Garment Illustrations
     ------------------------------------------------------------------------ */
  function shadeHex(hex, amount) {
    const clean = (hex || "#c8bfb2").replace("#", "");
    const full =
      clean.length === 3 ? clean.split("").map((ch) => ch + ch).join("") : clean.padEnd(6, "0").slice(0, 6);
    const num = parseInt(full, 16);
    const r = Math.min(255, Math.max(0, (num >> 16) + amount));
    const g = Math.min(255, Math.max(0, ((num >> 8) & 0xff) + amount));
    const b = Math.min(255, Math.max(0, (num & 0xff) + amount));
    return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
  }

  function isLightColor(hex) {
    const clean = (hex || "#c8bfb2").replace("#", "");
    const full =
      clean.length === 3 ? clean.split("").map((ch) => ch + ch).join("") : clean.padEnd(6, "0").slice(0, 6);
    const num = parseInt(full, 16);
    return (num >> 16) * 0.299 + ((num >> 8) & 0xff) * 0.587 + (num & 0xff) * 0.114 > 190;
  }

  function garmentSvg(item) {
    const fill = item.colorHex || "#c8bfb2";
    const stroke = isLightColor(fill) ? "#9c9489" : shadeHex(fill, -42);
    const detail = isLightColor(fill) ? "#b7afa3" : shadeHex(fill, 28);
    const style = item.style || STYLE_OPTIONS[item.category]?.[0]?.value || "shirt";

    const shapes = {
      shirt: `
        <path d="M28 18 L40 12 L50 19 L60 12 L72 18 L89 34 L77 45 L69 37 L69 86 L31 86 L31 37 L23 45 L11 34 Z" fill="${fill}" stroke="${stroke}" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M40 12 L50 25 L60 12" fill="none" stroke="${stroke}" stroke-width="2"/>
        <line x1="50" y1="25" x2="50" y2="85" stroke="${detail}" stroke-width="1.8"/>
        <circle cx="50" cy="36" r="1.6" fill="${stroke}"/>
        <circle cx="50" cy="49" r="1.6" fill="${stroke}"/>
        <circle cx="50" cy="62" r="1.6" fill="${stroke}"/>
        <circle cx="50" cy="75" r="1.6" fill="${stroke}"/>
      `,
      tee: `
        <path d="M32 18 Q50 28 68 18 L88 32 L78 47 L68 41 L68 84 L32 84 L32 41 L22 47 L12 32 Z" fill="${fill}" stroke="${stroke}" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M35 20 Q50 31 65 20" fill="none" stroke="${stroke}" stroke-width="2"/>
      `,
      sweater: `
        <path d="M32 16 Q50 23 68 16 L84 28 L89 66 L76 68 L70 40 L70 84 L30 84 L30 40 L24 68 L11 66 L16 28 Z" fill="${fill}" stroke="${stroke}" stroke-width="2.4" stroke-linejoin="round"/>
        <rect x="30" y="77" width="40" height="7" fill="${detail}" opacity="0.5"/>
        <path d="M34 17 Q50 25 66 17" fill="none" stroke="${stroke}" stroke-width="2.5"/>
      `,
      trousers: `
        <path d="M29 14 H71 L74 88 H55 L50 42 L45 88 H26 Z" fill="${fill}" stroke="${stroke}" stroke-width="2.4" stroke-linejoin="round"/>
        <line x1="29" y1="22" x2="71" y2="22" stroke="${stroke}" stroke-width="1.8"/>
        <line x1="50" y1="22" x2="50" y2="39" stroke="${detail}" stroke-width="1.8"/>
      `,
      skirt: `
        <path d="M33 18 H67 L81 84 Q50 90 19 84 Z" fill="${fill}" stroke="${stroke}" stroke-width="2.4" stroke-linejoin="round"/>
        <line x1="32" y1="26" x2="68" y2="26" stroke="${stroke}" stroke-width="1.8"/>
        <line x1="50" y1="26" x2="50" y2="85" stroke="${detail}" stroke-width="1.5" opacity="0.65"/>
      `,
      shorts: `
        <path d="M26 22 H74 L78 68 H55 L50 47 L45 68 H22 Z" fill="${fill}" stroke="${stroke}" stroke-width="2.4" stroke-linejoin="round"/>
        <line x1="26" y1="30" x2="74" y2="30" stroke="${stroke}" stroke-width="1.8"/>
      `,
      blazer: `
        <path d="M26 16 L41 12 L50 38 L59 12 L74 16 L89 35 L83 72 L71 70 L68 42 L68 84 L32 84 L32 42 L29 70 L17 72 L11 35 Z" fill="${fill}" stroke="${stroke}" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M41 12 L38 35 L50 48 L62 35 L59 12" fill="none" stroke="${stroke}" stroke-width="2"/>
        <line x1="50" y1="48" x2="50" y2="84" stroke="${stroke}" stroke-width="1.8"/>
        <circle cx="50" cy="59" r="2" fill="${detail}"/>
      `,
      coat: `
        <path d="M29 12 L42 9 L50 28 L58 9 L71 12 L88 30 L85 78 L73 78 L69 38 L71 90 H29 L31 38 L27 78 L15 78 L12 30 Z" fill="${fill}" stroke="${stroke}" stroke-width="2.4" stroke-linejoin="round"/>
        <rect x="29" y="50" width="42" height="5" rx="2" fill="${detail}" stroke="${stroke}" stroke-width="1.5"/>
        <line x1="50" y1="28" x2="50" y2="90" stroke="${stroke}" stroke-width="1.8"/>
      `,
      sneakers: `
        <path d="M12 62 L24 38 L42 42 L56 54 Q78 56 87 65 L87 74 H12 Z" fill="${fill}" stroke="${stroke}" stroke-width="2.4" stroke-linejoin="round"/>
        <rect x="12" y="68" width="75" height="7" rx="2" fill="#f7f5f2" stroke="${stroke}" stroke-width="1.8"/>
        <line x1="45" y1="45" x2="54" y2="49" stroke="${stroke}" stroke-width="2"/>
        <line x1="51" y1="50" x2="60" y2="53" stroke="${stroke}" stroke-width="2"/>
      `,
      loafers: `
        <path d="M14 66 L22 36 L44 38 Q56 55 82 57 Q89 60 88 69 L88 73 H14 Z" fill="${fill}" stroke="${stroke}" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M14 68 H88 V74 H63 V71 H38 V74 H14 Z" fill="${shadeHex(fill, -48)}"/>
        <path d="M46 47 Q56 49 62 56" fill="none" stroke="${detail}" stroke-width="2.2" stroke-linecap="round"/>
      `,
      bag: `
        <path d="M36 34 C36 16, 64 16, 64 34" fill="none" stroke="${stroke}" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M22 34 H78 L83 84 H17 Z" fill="${fill}" stroke="${stroke}" stroke-width="2.4" stroke-linejoin="round"/>
        <line x1="20" y1="45" x2="80" y2="45" stroke="${detail}" stroke-width="1.8"/>
      `,
      scarf: `
        <path d="M28 24 H72 C78 24 78 44 72 44 H28 C22 44 22 24 28 24 Z" fill="${fill}" stroke="${stroke}" stroke-width="2.4"/>
        <path d="M52 44 H69 L73 84 H56 Z" fill="${fill}" stroke="${stroke}" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M32 44 H47 L44 76 H29 Z" fill="${detail}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/>
      `,
      sunglasses: `
        <path d="M10 42 H90" stroke="${stroke}" stroke-width="3" stroke-linecap="round"/>
        <rect x="14" y="39" width="29" height="22" rx="9" fill="${fill}" stroke="${stroke}" stroke-width="2.6"/>
        <rect x="57" y="39" width="29" height="22" rx="9" fill="${fill}" stroke="${stroke}" stroke-width="2.6"/>
        <path d="M43 45 Q50 38 57 45" fill="none" stroke="${stroke}" stroke-width="2.6"/>
      `,
    };

    return `<svg viewBox="0 0 100 100" aria-hidden="true">${shapes[style] || shapes.shirt}</svg>`;
  }

  function renderVisualHtml(item) {
    if (item.image) {
      return `<img src="${escapeAttr(item.image)}" alt="${escapeAttr(item.name)}" />`;
    }
    return garmentSvg(item);
  }

  /* Always start at top on fresh open / refresh (no browser scroll restoration) */
  if ("scrollRestoration" in history) {
    history.scrollRestoration = "manual";
  }

  /* ------------------------------------------------------------------------
     B3. Scroll-Built 3D Wardrobe Canvas (Home — Pinned ~3 screens)
     Follows scroll BOTH ways:
       0.00–0.18: Pencil line-sketch outline
       0.16–0.36: 3D frame & depth walls
       0.34–0.54: Shelves, hanging rod & hangers
       0.52–0.70: Hinged two doors closing in
       0.68–0.84: Theme colour fill & warm interior light
       0.80–1.00: Glides & grows left while second headline appears on right
     Clicking finished wardrobe swings doors open & shows "Go to your wardrobe"
     ------------------------------------------------------------------------ */
  let closetOpen = false;
  let leftHomeSection = false;
  let scrollProgress = 0;
  let doorOpenAmount = 0;
  let doorAnimRaf = 0;

  function clamp01(v) {
    return Math.max(0, Math.min(1, v));
  }

  function seg(p, a, b) {
    return clamp01((p - a) / (b - a));
  }

  function setClosetOpen(open) {
    closetOpen = Boolean(open);
    const anchor = document.getElementById("home-wardrobe-anchor");
    const cta = document.getElementById("btn-go-to-wardrobe");
    const hint = document.getElementById("wardrobe-scroll-hint");
    if (anchor) anchor.setAttribute("aria-expanded", String(closetOpen));
    if (cta) cta.hidden = !closetOpen;
    if (hint && scrollProgress >= 0.74) {
      hint.hidden = false;
      hint.textContent = closetOpen ? "Click wardrobe to close" : "Click wardrobe to open doors";
    }
    animateDoorOpen();
  }

  function animateDoorOpen() {
    if (doorAnimRaf) cancelAnimationFrame(doorAnimRaf);
    const target = closetOpen ? 1 : 0;
    const step = () => {
      const diff = target - doorOpenAmount;
      if (Math.abs(diff) > 0.008) {
        doorOpenAmount += diff * 0.16;
        drawScrollWardrobe();
        doorAnimRaf = requestAnimationFrame(step);
      } else {
        doorOpenAmount = target;
        drawScrollWardrobe();
        doorAnimRaf = 0;
      }
    };
    doorAnimRaf = requestAnimationFrame(step);
  }

  function drawScrollWardrobe() {
    const canvas = document.getElementById("wardrobe-3d-canvas");
    const cta = document.getElementById("btn-go-to-wardrobe");
    if (!canvas) return;
    // Use untransformed layout dimensions so canvas & overlay CTA coordinates match even during scale()
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = Math.round(w * dpr);
    const ch = Math.round(h * dpr);
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    const p = scrollProgress;
    // Completely empty area at scroll position 0 (no lines, shadows, or labels)
    if (p <= 0.002) {
      if (cta) cta.hidden = true;
      ctx.restore();
      return;
    }

    // Fully solid, opaque parts assembling one after another (no sketch, dashes, or see-through doors)
    const pBase = seg(p, 0.02, 0.18);
    const pBox = seg(p, 0.14, 0.38);
    const pShelves = seg(p, 0.34, 0.56);
    const pDoors = seg(p, 0.50, 0.74);
    const pLight = seg(p, 0.66, 0.84);

    const cx = w * 0.5;
    const cy = h * 0.51;
    const cabW = Math.min(w * 0.62, 240);
    const cabH = Math.min(h * 0.72, 310);
    const x0 = cx - cabW * 0.5;
    const y0 = cy - cabH * 0.5;
    const x1 = cx + cabW * 0.5;
    const y1 = cy + cabH * 0.5;
    const crownH = cabH * (14 / 310);
    const plinthH = cabH * (14 / 310);
    const stileW = Math.max(7, cabW * (9 / 240));
    const innerTop = y0 + crownH - 2;
    const innerBottom = y1 - plinthH;
    const innerH = innerBottom - innerTop;
    const innerX = x0 + stileW;
    const innerW = cabW - stileW * 2;
    const depth = (cabW * (22 / 240)) * pBox + (cabW * (8 / 240)) * pDoors;

    // Proportional interior shelf & rod coordinates (matches desktop ratios & scales on mobile)
    const topShelfY = y0 + cabH * (52 / 310);
    const rodY = y0 + cabH * (84 / 310);
    const hangerDrop = cabH * (18 / 310);
    const lowerShelfY = y1 - cabH * (86 / 310);
    const bottomShelfY = y1 - cabH * (50 / 310);

    // Helper: subtle vertical wood grain texture lines inside solid panels
    const drawWoodGrain = (gx, gy, gw, gh, alpha, count) => {
      if (gw < 4 || gh < 4) return;
      ctx.save();
      ctx.fillStyle = `rgba(34, 20, 11, ${alpha})`;
      for (let i = 1; i <= count; i++) {
        const lx = gx + (gw / (count + 1)) * i;
        ctx.fillRect(lx, gy, 1, gh);
      }
      ctx.restore();
    };

    // 1. Solid plinth base & soft contact shadow
    if (pBase > 0) {
      const sg = ctx.createRadialGradient(cx, y1 + 16, 10, cx, y1 + 16, cabW * 0.72);
      sg.addColorStop(0, "rgba(31, 30, 28, 0.2)");
      sg.addColorStop(1, "rgba(31, 30, 28, 0)");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.ellipse(cx, y1 + 16, cabW * 0.68 * pBase, 20 * pBase, 0, 0, Math.PI * 2);
      ctx.fill();

      const plinthW = (cabW + 8) * pBase;
      const plinthX = cx - plinthW * 0.5;
      const pg = ctx.createLinearGradient(0, innerBottom, 0, y1);
      pg.addColorStop(0, "#643f28");
      pg.addColorStop(1, "#4b2e1c");
      ctx.fillStyle = pg;
      ctx.fillRect(plinthX, innerBottom, plinthW, plinthH);
    }

    // 2. Solid interior back panel, 3D depth side wall, left/right stiles & crown molding
    if (pBox > 0) {
      ctx.save();
      const boxH = innerH * pBox;
      const boxTop = innerBottom - boxH;

      // Solid 3D right depth side face (final wood gradient)
      if (depth > 1) {
        const sideG = ctx.createLinearGradient(x1, 0, x1 + depth * 0.75, 0);
        sideG.addColorStop(0, "#643f28");
        sideG.addColorStop(1, "#482c1b");
        ctx.beginPath();
        ctx.moveTo(x1, boxTop);
        ctx.lineTo(x1 + depth * 0.75, boxTop + depth * 0.34);
        ctx.lineTo(x1 + depth * 0.75, innerBottom - depth * 0.08);
        ctx.lineTo(x1, innerBottom);
        ctx.closePath();
        ctx.fillStyle = sideG;
        ctx.fill();
      }

      // Solid opaque interior back panel (rich warm walnut wood)
      const backG = ctx.createLinearGradient(0, boxTop, 0, innerBottom);
      backG.addColorStop(0, "#3b291e");
      backG.addColorStop(0.5, "#4c3629");
      backG.addColorStop(1, "#38271d");
      ctx.fillStyle = backG;
      ctx.fillRect(innerX, boxTop, innerW, boxH);
      drawWoodGrain(innerX, boxTop, innerW, boxH, 0.14, 7);

      // Solid left & right side stiles
      const stileG = ctx.createLinearGradient(x0, 0, x0 + stileW, 0);
      stileG.addColorStop(0, "#835639");
      stileG.addColorStop(1, "#5e3b25");
      ctx.fillStyle = stileG;
      ctx.fillRect(x0, boxTop, stileW, boxH);
      const stileGR = ctx.createLinearGradient(x1 - stileW, 0, x1, 0);
      stileGR.addColorStop(0, "#5e3b25");
      stileGR.addColorStop(1, "#7a4f34");
      ctx.fillStyle = stileGR;
      ctx.fillRect(x1 - stileW, boxTop, stileW, boxH);

      // Solid crown molding attached directly to top edge of cabinet as box finishes
      if (pBox > 0.85) {
        const pCrown = seg(pBox, 0.85, 1.0);
        const crownW = (cabW + 12) * pCrown;
        const cg = ctx.createLinearGradient(0, boxTop - crownH + 2, 0, boxTop + 2);
        cg.addColorStop(0, "#946646");
        cg.addColorStop(0.65, "#7a4f34");
        cg.addColorStop(1, "#5c3924");
        ctx.fillStyle = cg;
        ctx.fillRect(cx - crownW * 0.5, boxTop - crownH + 2, crownW, crownH);
      }
      ctx.restore();
    }

    // 3. Warm interior lighting (strictly inside back cavity, hidden behind closed doors)
    const lightStrength = Math.max(pLight * 0.55, doorOpenAmount * 0.95);
    if (lightStrength > 0.02 && pBox > 0.8) {
      const lg = ctx.createRadialGradient(cx, innerTop + 10, 6, cx, innerTop + innerH * 0.34, cabW * 0.72);
      lg.addColorStop(0, `rgba(255, 240, 206, ${(lightStrength * 0.9).toFixed(2)})`);
      lg.addColorStop(0.5, `rgba(241, 210, 166, ${(lightStrength * 0.32).toFixed(2)})`);
      lg.addColorStop(1, "rgba(255, 240, 206, 0)");
      ctx.fillStyle = lg;
      ctx.fillRect(innerX, innerTop, innerW, innerH);
    }

    // 4. Solid shelves, hanging rod & hangers (strictly inside cavity)
    if (pShelves > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(innerX, innerTop, innerW, innerH);
      ctx.clip();

      const shelfSpan = innerW * pShelves;
      const shelfG = ctx.createLinearGradient(0, 0, 0, 7);
      shelfG.addColorStop(0, "#dfcfb9");
      shelfG.addColorStop(1, "#a99176");
      ctx.fillStyle = shelfG;

      // Top shelf
      ctx.fillStyle = "#d8c7b3";
      ctx.fillRect(innerX, topShelfY, shelfSpan, 7);
      ctx.fillStyle = "#9d8468";
      ctx.fillRect(innerX, topShelfY + 5, shelfSpan, 2);

      // Lower shelves
      ctx.fillStyle = "#d8c7b3";
      ctx.fillRect(innerX, lowerShelfY, shelfSpan, 6);
      ctx.fillRect(innerX, bottomShelfY, shelfSpan, 6);
      ctx.fillStyle = "#9d8468";
      ctx.fillRect(innerX, lowerShelfY + 4, shelfSpan, 2);
      ctx.fillRect(innerX, bottomShelfY + 4, shelfSpan, 2);

      // Solid brushed hanging rod
      const rodG = ctx.createLinearGradient(0, rodY, 0, rodY + 5);
      rodG.addColorStop(0, "#f5eadc");
      rodG.addColorStop(1, "#b49b7d");
      ctx.fillStyle = rodG;
      ctx.fillRect(innerX + 1, rodY, Math.max(0, shelfSpan - 2), 5);

      // 3 solid wooden hangers
      if (pShelves > 0.35) {
        const hangerCount = pShelves > 0.8 ? 3 : pShelves > 0.55 ? 2 : 1;
        const hangerW = Math.min(20, innerW * 0.095);
        [0.24, 0.5, 0.76].slice(0, hangerCount).forEach((frac) => {
          const hx = x0 + cabW * frac;
          const hy = rodY + 5;
          ctx.beginPath();
          ctx.strokeStyle = "#f0e2ce";
          ctx.lineWidth = 2;
          ctx.arc(hx, hy - 3, 3.8, Math.PI, 0, false);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(hx, hy + 1);
          ctx.lineTo(hx - hangerW, hy + hangerDrop);
          ctx.lineTo(hx + hangerW, hy + hangerDrop);
          ctx.closePath();
          ctx.fillStyle = "#d6c0a6";
          ctx.fill();
          ctx.strokeStyle = "#8d7156";
          ctx.lineWidth = 1;
          ctx.stroke();
        });
      }
      ctx.restore();
    }

    // 5. Solid opaque hinged two doors
    // Slide/close cleanly in front of interior — completely opaque so shelves/hangers never bleed through
    const doorsFullyClosed = pDoors >= 0.99 && doorOpenAmount < 0.01;
    if (pDoors > 0) {
      const halfW = cabW * 0.5;
      const doorH = innerH;
      const doorTop = innerTop;

      // Slide/scale closed solidly from outer edges during scroll, swing open on click
      const slideIn = pDoors;
      const openFactor = doorOpenAmount * 0.91;
      const baseDoorW = halfW * slideIn;
      const visW = Math.max(10, baseDoorW * (1 - openFactor * 0.88));
      const skewY = openFactor * (cabH * 0.08);

      const drawSolidDoor = (isLeft) => {
        const outerX = isLeft ? x0 : x1;
        const innerEdgeX = isLeft ? x0 + visW : x1 - visW;
        const topInnerY = doorTop - skewY * 0.42;
        const botInnerY = doorTop + doorH + skewY * 0.42;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(outerX, doorTop);
        ctx.lineTo(innerEdgeX, topInnerY);
        ctx.lineTo(innerEdgeX, botInnerY);
        ctx.lineTo(outerX, doorTop + doorH);
        ctx.closePath();

        // 100% opaque ivory-linen door wood gradient
        const dg = ctx.createLinearGradient(outerX, doorTop, innerEdgeX, doorTop + doorH);
        dg.addColorStop(0, "#fbf9f6");
        dg.addColorStop(0.55, "#f1ebe2");
        dg.addColorStop(1, "#e2d6c6");
        ctx.fillStyle = dg;
        ctx.fill();

        // Subtle solid wood bevel border
        ctx.strokeStyle = "#b8a48d";
        ctx.lineWidth = 1.25;
        ctx.stroke();

        // Subtle wood-grain sheen & solid recessed door panels when wide enough
        if (visW > 26 && openFactor < 0.72) {
          const pad = Math.min(11, visW * 0.12);
          const panelW = Math.max(0, visW - pad * 2);
          const px = isLeft ? outerX + pad : innerEdgeX + pad;

          const drawPanel = (py, ph) => {
            ctx.fillStyle = "#e8dfd2";
            ctx.fillRect(px, py, panelW, ph);
            ctx.fillStyle = "#d9cdbc";
            ctx.fillRect(px, py, panelW, 1.5);
            ctx.fillStyle = "#f9f6f1";
            ctx.fillRect(px, py + ph - 1.5, panelW, 1.5);
            ctx.strokeStyle = "rgba(122, 79, 52, 0.24)";
            ctx.lineWidth = 1;
            ctx.strokeRect(px, py, panelW, ph);
          };

          drawPanel(doorTop + doorH * 0.06, doorH * 0.49);
          drawPanel(doorTop + doorH * 0.60, doorH * 0.34);

          // Solid walnut handle
          const hW = 5;
          const hH = Math.max(24, doorH * 0.14);
          const hX = isLeft ? innerEdgeX - Math.min(12, visW * 0.18) : innerEdgeX + Math.min(7, visW * 0.12);
          const hY = doorTop + doorH * 0.5 - hH * 0.5;
          const hg = ctx.createLinearGradient(hX, 0, hX + hW, 0);
          hg.addColorStop(0, "#9a6c4c");
          hg.addColorStop(0.55, "#7a4f34");
          hg.addColorStop(1, "#52321e");
          ctx.fillStyle = hg;
          ctx.fillRect(hX, hY, hW, hH);
        }
        ctx.restore();
      };

      drawSolidDoor(true);
      drawSolidDoor(false);

      // Clean center seam shadow when closed so the two doors sit flush with zero bleed
      if (doorsFullyClosed) {
        ctx.fillStyle = "#c1ae98";
        ctx.fillRect(cx - 0.75, doorTop, 1.5, doorH);
      }
    }

    // Position engraved "Go to wardrobe" strictly INSIDE the open interior back panel,
    // centered vertically between the hangers bottom (rodY + 5 + hangerDrop) and lowerShelfY
    if (cta) {
      const innerCenterY = (rodY + 5 + hangerDrop + lowerShelfY) * 0.5;
      const fontSize = Math.max(9.5, Math.min(11.5, cabW * 0.048));
      const openDoorwayW = Math.max(76, cabW - 60);
      cta.style.left = `${cx.toFixed(1)}px`;
      cta.style.top = `${innerCenterY.toFixed(1)}px`;
      cta.style.maxWidth = `${openDoorwayW.toFixed(0)}px`;
      cta.style.fontSize = `${fontSize.toFixed(1)}px`;
      const showCta = closetOpen && doorOpenAmount > 0.35 && pDoors >= 0.9;
      cta.style.opacity = showCta ? String(seg(doorOpenAmount, 0.35, 0.9).toFixed(2)) : "0";
      cta.hidden = !showCta;
      cta.tabIndex = showCta ? 0 : -1;
    }

    ctx.restore();
  }

  function updateHomeScrollScene() {
    const track = document.getElementById("home-scroll-track");
    const intro = document.getElementById("home-intro-copy");
    const anchor = document.getElementById("home-wardrobe-anchor");
    const second = document.getElementById("home-second-headline");
    const bar = document.getElementById("home-scroll-progress-bar");
    const hint = document.getElementById("wardrobe-scroll-hint");
    if (!track || !anchor) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      scrollProgress = 1;
      if (bar) bar.style.transform = "scaleX(1)";
      if (hint) {
        hint.hidden = false;
        hint.textContent = closetOpen ? "Click wardrobe to close" : "Click wardrobe to open doors";
      }
      anchor.classList.add("is-interactive");
      drawScrollWardrobe();
      return;
    }

    const rect = track.getBoundingClientRect();
    const maxScroll = Math.max(1, track.offsetHeight - window.innerHeight + 70);
    scrollProgress = window.scrollY <= 1 ? 0 : clamp01(-rect.top / maxScroll);

    if (bar) bar.style.transform = `scaleX(${scrollProgress.toFixed(3)})`;

    // Close doors automatically if user scrolls back up before wardrobe finishes building
    if (scrollProgress < 0.74 && closetOpen) {
      setClosetOpen(false);
    }

    const glide = seg(scrollProgress, 0.76, 1.0);
    const isDesktop = window.innerWidth > 860;

    if (isDesktop) {
      // Glide and grow from right (72%) to left (28%)
      const leftPct = 72 - glide * 44;
      const scale = 1 + glide * 0.12;
      anchor.style.left = `${leftPct.toFixed(2)}%`;
      anchor.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(3)})`;

      if (intro) {
        intro.style.opacity = String((1 - seg(scrollProgress, 0.62, 0.85)).toFixed(3));
        intro.style.transform = `translate3d(0, ${(-seg(scrollProgress, 0.62, 0.85) * 26).toFixed(1)}px, 0)`;
      }

      if (second) {
        second.style.opacity = String(glide.toFixed(3));
        second.style.transform = `translate3d(${((1 - glide) * 32).toFixed(1)}px, -50%, 0)`;
        second.classList.toggle("is-active", glide > 0.55);
        second.setAttribute("aria-hidden", String(glide <= 0.55));
      }
    } else if (second) {
      second.style.opacity = String(Math.max(0.25, glide).toFixed(3));
      second.classList.toggle("is-active", glide > 0.2);
      second.setAttribute("aria-hidden", "false");
    }

    const readyToOpen = scrollProgress >= 0.74;
    anchor.classList.toggle("is-interactive", readyToOpen);
    if (hint) {
      if (!readyToOpen) {
        hint.hidden = true;
        hint.textContent = "";
      } else {
        hint.hidden = false;
        hint.textContent = closetOpen ? "Click wardrobe to close" : "Click wardrobe to open doors";
      }
    }

    drawScrollWardrobe();
  }

  function initHomeCloset() {
    const anchor = document.getElementById("home-wardrobe-anchor");
    const goBtn = document.getElementById("btn-go-to-wardrobe");
    if (!anchor) return;

    anchor.addEventListener("click", (e) => {
      if (e.target.closest("#btn-go-to-wardrobe")) return;
      if (scrollProgress < 0.74) return;
      setClosetOpen(!closetOpen);
    });

    anchor.addEventListener("keydown", (e) => {
      if (e.target === goBtn) return;
      if (scrollProgress < 0.74) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        setClosetOpen(!closetOpen);
      }
    });

    if (goBtn) {
      goBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        setClosetOpen(false);
        setRoute("wardrobe");
      });
    }

    let rafId = 0;
    const onScroll = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(() => {
          rafId = 0;
          updateHomeScrollScene();
        });
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    updateHomeScrollScene();
  }

  /* ------------------------------------------------------------------------
     2. Global Subtle 3D Cursor-Proximity Tilt & Sliding Feel
     Nearby elements tilt and shift smoothly in the same direction as cursor
     ------------------------------------------------------------------------ */
  function initGlobalTilt() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let mx = -9999;
    let my = -9999;
    let active = false;
    let rafId = 0;
    const states = new WeakMap();

    const getTargets = () => {
      const view = document.querySelector(".view.is-active");
      if (!view) return [];
      return [...view.querySelectorAll("[data-tilt-card], .item-card, .outfit-card, .btn-primary, .btn-secondary")];
    };

    const tick = () => {
      const targets = getTargets();
      let stillMoving = false;
      const radius = 430;

      for (let i = 0; i < targets.length; i++) {
        const el = targets[i];
        const isBtn = el.classList.contains("btn");
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) continue;

        let st = states.get(el);
        if (!st) {
          st = { rx: 0, ry: 0, tx: 0, ty: 0 };
          states.set(el, st);
        }

        let targetRx = 0;
        let targetRy = 0;
        let targetTx = 0;
        let targetTy = 0;

        if (active) {
          const cx = r.left + r.width * 0.5;
          const cy = r.top + r.height * 0.5;
          const dx = mx - cx;
          const dy = my - cy;
          const dist = Math.hypot(dx, dy);

          if (dist < radius) {
            const proximity = 1 - dist / radius;
            const falloff = proximity * proximity;
            const nx = Math.max(-1, Math.min(1, dx / (r.width * 0.65 + 110)));
            const ny = Math.max(-1, Math.min(1, dy / (r.height * 0.65 + 110)));
            const maxTilt = isBtn ? 6 : 4.2;
            const maxShift = isBtn ? 5 : 7;

            // Smooth slide & tilt in the same direction as the cursor
            targetTx = nx * falloff * maxShift;
            targetTy = ny * falloff * maxShift;
            targetRy = nx * falloff * maxTilt;
            targetRx = -ny * falloff * maxTilt;
          }
        }

        st.rx += (targetRx - st.rx) * 0.14;
        st.ry += (targetRy - st.ry) * 0.14;
        st.tx += (targetTx - st.tx) * 0.14;
        st.ty += (targetTy - st.ty) * 0.14;

        const mag = Math.abs(st.rx) + Math.abs(st.ry) + Math.abs(st.tx) + Math.abs(st.ty);
        if (mag > 0.02) {
          el.style.transform = `perspective(1050px) translate3d(${st.tx.toFixed(2)}px, ${st.ty.toFixed(2)}px, 0) rotateX(${st.rx.toFixed(2)}deg) rotateY(${st.ry.toFixed(2)}deg)`;
          stillMoving = true;
        } else if (el.style.transform) {
          el.style.transform = "";
        }
      }

      if (stillMoving) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const schedule = () => {
      if (!rafId) rafId = requestAnimationFrame(tick);
    };

    document.addEventListener(
      "pointermove",
      (e) => {
        if (e.pointerType === "touch") return;
        mx = e.clientX;
        my = e.clientY;
        active = true;
        schedule();
      },
      { passive: true }
    );

    document.addEventListener("pointerleave", () => {
      active = false;
      schedule();
    });
  }

  /* ------------------------------------------------------------------------
     A2. Click / Tap ONLY Navigation (no hover-to-open, no dwell, no slide)
     Keyboard arrow focus + Enter remain supported
     ------------------------------------------------------------------------ */
  function initSmartNavigation() {
    const nav = document.getElementById("primary-nav");
    if (!nav) return;
    const links = [...nav.querySelectorAll(".nav-link")];

    nav.addEventListener("keydown", (e) => {
      const idx = links.indexOf(document.activeElement);
      if (idx === -1) return;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        links[(idx + 1) % links.length].focus();
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        links[(idx - 1 + links.length) % links.length].focus();
      }
    });
  }

  /* ------------------------------------------------------------------------
     Navigation / Hash Routing
     ------------------------------------------------------------------------ */
  function setActiveNavHighlight(route) {
    const prev = ui.route;
    ui.route = route;
    if (route !== "home") {
      leftHomeSection = true;
    } else if (prev !== "home" || leftHomeSection) {
      leftHomeSection = false;
      setClosetOpen(false);
    }
    document.querySelectorAll(".nav-link").forEach((link) => {
      const isActive = link.dataset.route === route;
      link.classList.toggle("is-active", isActive);
      link.classList.remove("is-dwelling");
      if (isActive) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
  }

  function setRoute(route, updateHash = true, doScroll = true) {
    const validRoute = ROUTES.includes(route) ? route : "home";
    if (validRoute === "home") {
      setClosetOpen(false);
    }
    setActiveNavHighlight(validRoute);

    if (updateHash && window.location.hash !== `#${validRoute}`) {
      window.location.hash = validRoute;
    }

    closeMobileNav();

    const target = document.getElementById(`view-${validRoute}`);
    if (doScroll && target) {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const destTop = validRoute === "home" ? 0 : target.getBoundingClientRect().top + window.scrollY - 70;
      window.scrollTo({
        top: Math.max(0, Math.round(destTop)),
        behavior: reduced ? "auto" : "smooth",
      });
    }
  }

  function renderAllSections() {
    renderHome();
    renderWardrobe();
    renderOutfitBoard();
    renderSuggestions();
  }

  /* ------------------------------------------------------------------------
     PHASE 3: Cursor Glow, Hero Parallax, Scroll-Linked 3D Section Transitions
     ------------------------------------------------------------------------ */
  const isWeakDevice =
    (typeof navigator.hardwareConcurrency === "number" && navigator.hardwareConcurrency <= 4) ||
    (typeof navigator.deviceMemory === "number" && navigator.deviceMemory <= 4);

  function initCursorGlowAndParallax() {
    if (isWeakDevice) document.body.classList.add("is-weak-device");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const layers = [...document.querySelectorAll("[data-parallax-layer]")];
    let tx = 0;
    let ty = 0;
    let rafId = 0;

    const tick = () => {
      rafId = 0;
      const normX = (tx / Math.max(1, window.innerWidth) - 0.5) * 2;
      const normY = (ty / Math.max(1, window.innerHeight) - 0.5) * 2;
      const factor = isWeakDevice ? 0.45 : 1;

      layers.forEach((el) => {
        const depth = parseFloat(el.dataset.parallaxLayer) || 0;
        const px = normX * depth * 420 * factor;
        const py = normY * depth * 320 * factor;
        el.style.transform = `translate3d(${px.toFixed(2)}px, ${py.toFixed(2)}px, 0)`;
      });
    };

    document.addEventListener(
      "pointermove",
      (e) => {
        if (e.pointerType === "touch") return;
        tx = e.clientX;
        ty = e.clientY;
        if (!rafId) rafId = requestAnimationFrame(tick);
      },
      { passive: true }
    );
  }

  function initScrollExperience() {
    let navSyncRaf = 0;

    const syncActiveNav = () => {
      navSyncRaf = 0;
      const headerLine = 74;
      let active = "home";
      for (let i = 0; i < ROUTES.length; i++) {
        const name = ROUTES[i];
        const section = document.getElementById(`view-${name}`);
        if (!section) continue;
        if (section.getBoundingClientRect().top <= headerLine) {
          active = name;
        }
      }
      setActiveNavHighlight(active);
    };

    const scheduleNavSync = () => {
      if (!navSyncRaf) navSyncRaf = requestAnimationFrame(syncActiveNav);
    };

    window.addEventListener("scroll", scheduleNavSync, { passive: true });
    window.addEventListener("resize", scheduleNavSync);
    scheduleNavSync();
  }

  /* A3: Gallery 3D mannequin models completely removed; clean saved-outfits grid remains below */

  function closeMobileNav() {
    const nav = document.getElementById("primary-nav");
    const toggle = document.querySelector(".nav-toggle");
    if (nav && toggle) {
      nav.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
    }
  }

  /* ------------------------------------------------------------------------
     Home View
     ------------------------------------------------------------------------ */
  function renderHome() {
    const categoriesPresent = new Set(state.items.map((i) => i.category)).size;
    document.getElementById("stat-pieces").textContent = String(state.items.length);
    document.getElementById("stat-categories").textContent = String(categoriesPresent);
    document.getElementById("stat-outfits").textContent = String(state.outfits.length);

    const captionEl = document.getElementById("hero-look-caption");
    if (captionEl) {
      captionEl.textContent = state.outfits.length > 0 ? state.outfits[0].name : "Your Digital Wardrobe";
    }
  }

  /* ------------------------------------------------------------------------
     Wardrobe View (with Edit, Remove, Preview, Outfit, Export/Import Backup)
     ------------------------------------------------------------------------ */
  function renderWardrobe() {
    const filterEl = document.getElementById("category-filters");
    const cats = ["All", ...CATEGORIES];
    filterEl.innerHTML = cats
      .map((cat) => {
        const active = ui.wardrobeCategory === cat ? "is-active" : "";
        return `<button type="button" class="chip ${active}" data-filter-cat="${escapeAttr(cat)}">${escapeHtml(cat)}</button>`;
      })
      .join("");

    const search = ui.wardrobeSearch.trim().toLowerCase();
    const filtered = state.items.filter((item) => {
      if (ui.wardrobeCategory !== "All" && item.category !== ui.wardrobeCategory) return false;
      if (ui.wardrobeSeason !== "All" && item.season !== ui.wardrobeSeason && item.season !== "All-Season") {
        return false;
      }
      if (search) {
        const haystack = `${item.name} ${item.colorName} ${item.category} ${item.occasion} ${item.notes}`.toLowerCase();
        if (!haystack.includes(search)) return false;
      }
      return true;
    });

    document.getElementById("wardrobe-count").textContent =
      `Showing ${filtered.length} of ${state.items.length} ${state.items.length === 1 ? "piece" : "pieces"}`;

    const grid = document.getElementById("wardrobe-grid");
    if (state.items.length === 0) {
      grid.innerHTML = `
        <div class="empty-state">
          <h3>Your wardrobe is empty</h3>
          <p>Add your own clothing items or load a starter sample set to explore.</p>
          <div class="hero-actions" style="justify-content:center;">
            <button type="button" class="btn btn-primary" data-open-add-modal>Add Clothing</button>
            <button type="button" class="btn btn-secondary" id="btn-load-samples">Load Sample Items</button>
          </div>
        </div>
      `;
      return;
    }

    if (filtered.length === 0) {
      grid.innerHTML = `
        <div class="empty-state">
          <h3>No matching items</h3>
          <p>Try clearing your search or switching category and season filters.</p>
          <button type="button" class="btn btn-secondary" id="btn-reset-filters">Reset Filters</button>
        </div>
      `;
      return;
    }

    grid.innerHTML = filtered
      .map((item) => {
        const canPreview = Boolean(mapToMannequinSlot(item.category));
        return `
          <article class="item-card">
            <div class="item-visual">${renderVisualHtml(item)}</div>
            <div class="item-body">
              <span class="item-category-label">${escapeHtml(item.category)}</span>
              <h3 class="item-title">${escapeHtml(item.name)}</h3>
              <div class="item-meta">
                <span class="color-dot" style="background:${escapeAttr(item.colorHex)}"></span>
                <span>${escapeHtml(item.colorName)}</span>
              </div>
              <div class="item-tags">
                <span class="tag">${escapeHtml(item.season)}</span>
                <span class="tag">${escapeHtml(item.occasion)}</span>
              </div>
              ${item.notes ? `<p class="item-notes">${escapeHtml(item.notes)}</p>` : ""}
            </div>
            <div class="item-actions">
              <div class="item-action-group">
                ${canPreview ? `<button type="button" class="btn btn-ghost btn-sm" data-preview-item="${escapeAttr(item.id)}">Preview</button>` : ""}
                <button type="button" class="btn btn-ghost btn-sm" data-send-to-board="${escapeAttr(item.id)}">Board</button>
                <button type="button" class="btn btn-ghost btn-sm" data-edit-item="${escapeAttr(item.id)}">Edit</button>
              </div>
              <button type="button" class="btn btn-danger-ghost" data-delete-item="${escapeAttr(item.id)}">Remove</button>
            </div>
          </article>
        `;
      })
      .join("");
  }

  /* ------------------------------------------------------------------------
     Outfit Board View
     ------------------------------------------------------------------------ */
  function renderOutfitBoard() {
    const slotsEl = document.getElementById("board-slots");
    slotsEl.innerHTML = CATEGORIES.map((cat) => {
      const selectedId = ui.boardSelection[cat];
      const item = selectedId ? getItemById(selectedId) : null;
      const active = ui.activeBoardSlot === cat ? "is-active" : "";
      const filled = item ? "is-filled" : "";
      return `
        <div class="slot-card ${filled} ${active}" role="button" tabindex="0" data-slot-select="${escapeAttr(cat)}">
          <div class="slot-visual">
            ${item ? renderVisualHtml(item) : `<span class="slot-placeholder">+ Pick ${escapeHtml(cat)}</span>`}
          </div>
          <div class="slot-footer">
            <div class="slot-text">
              <span class="slot-label">${escapeHtml(cat)}</span>
              <span class="slot-name">${item ? escapeHtml(item.name) : "Empty"}</span>
            </div>
            ${item ? `<button type="button" class="slot-clear-btn" data-slot-clear="${escapeAttr(cat)}" aria-label="Clear ${escapeAttr(cat)}">&times;</button>` : ""}
          </div>
        </div>
      `;
    }).join("");

    document.getElementById("picker-tabs").innerHTML = CATEGORIES.map((cat) => {
      const active = ui.activeBoardSlot === cat ? "is-active" : "";
      return `<button type="button" class="chip ${active}" role="tab" aria-selected="${ui.activeBoardSlot === cat}" data-slot-select="${escapeAttr(cat)}">${escapeHtml(cat)}</button>`;
    }).join("");

    const pickerEl = document.getElementById("picker-grid");
    const candidates = state.items.filter((item) => item.category === ui.activeBoardSlot);

    if (candidates.length === 0) {
      pickerEl.innerHTML = `
        <div class="empty-state" style="padding:1.75rem 1rem;">
          <h3>No ${escapeHtml(ui.activeBoardSlot)}</h3>
          <p>Add an item in this category to use it on your board.</p>
          <button type="button" class="btn btn-primary btn-sm" data-open-add-modal data-default-cat="${escapeAttr(ui.activeBoardSlot)}">Add ${escapeHtml(ui.activeBoardSlot)}</button>
        </div>
      `;
    } else {
      pickerEl.innerHTML = candidates
        .map((item) => {
          const isSelected = ui.boardSelection[ui.activeBoardSlot] === item.id;
          return `
            <button type="button" class="picker-item ${isSelected ? "is-selected" : ""}" data-pick-item="${escapeAttr(item.id)}">
              <div class="picker-item-visual">${renderVisualHtml(item)}</div>
              <div class="picker-item-meta">
                <span class="picker-item-title">${escapeHtml(item.name)}</span>
                <span class="picker-item-color">
                  <span class="color-dot" style="background:${escapeAttr(item.colorHex)}"></span>
                  ${escapeHtml(item.colorName)}
                </span>
              </div>
            </button>
          `;
        })
        .join("");
    }

    renderSavedOutfits();
  }

  function renderSavedOutfits() {
    document.getElementById("saved-outfits-count").textContent = `${state.outfits.length} saved`;
    const grid = document.getElementById("saved-outfits-grid");

    if (state.outfits.length === 0) {
      grid.innerHTML = `
        <div class="empty-state" style="padding:2rem 1rem;">
          <h3>No saved outfits yet</h3>
          <p>Select at least two pieces above, give your look a name, and save it here.</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = state.outfits
      .map((outfit) => {
        const pieces = CATEGORIES.map((cat) => getItemById(outfit.slots[cat])).filter(Boolean);
        return `
          <article class="outfit-card">
            <div class="outfit-card-header">
              <div>
                <h3 class="outfit-card-title">${escapeHtml(outfit.name)}</h3>
                <p class="outfit-card-sub">${pieces.length} ${pieces.length === 1 ? "piece" : "pieces"}</p>
              </div>
            </div>
            <div class="outfit-collage">
              ${pieces
            .slice(0, 4)
            .map((item) => `<div class="mini-tile" title="${escapeAttr(item.name)}">${renderVisualHtml(item)}</div>`)
            .join("")}
            </div>
            <ul class="outfit-piece-list">
              ${pieces.map((item) => `<li class="tag">${escapeHtml(item.name)}</li>`).join("")}
            </ul>
            <div class="outfit-card-actions">
              <div class="item-action-group">
                <button type="button" class="btn btn-secondary btn-sm" data-load-outfit="${escapeAttr(outfit.id)}">Load</button>
                <button type="button" class="btn btn-ghost btn-sm" data-preview-outfit="${escapeAttr(outfit.id)}">Preview</button>
              </div>
              <button type="button" class="btn btn-danger-ghost" data-delete-outfit="${escapeAttr(outfit.id)}">Delete</button>
            </div>
          </article>
        `;
      })
      .join("");
  }

  /* ------------------------------------------------------------------------
     Export / Import Backup (preserves existing data via merge)
     ------------------------------------------------------------------------ */
  function exportBackup() {
    const payload = {
      app: "Closet Orbit Digital Wardrobe",
      version: 1,
      exportedAt: new Date().toISOString(),
      items: state.items,
      outfits: state.outfits,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `atelier-wardrobe-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`Exported ${state.items.length} items and ${state.outfits.length} outfits.`);
  }

  function importBackupFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        if (!parsed || !Array.isArray(parsed.items) || !Array.isArray(parsed.outfits)) {
          showToast("Invalid backup file format.");
          return;
        }
        if (isSignedIn()) {
          importBackupToCloud(parsed);
          return;
        }
        const existingItemIds = new Set(state.items.map((i) => i.id));
        const existingOutfitIds = new Set(state.outfits.map((o) => o.id));
        let addedItems = 0;
        let addedOutfits = 0;

        parsed.items.forEach((item) => {
          if (item && item.id && item.name && item.category && !existingItemIds.has(item.id)) {
            state.items.push(item);
            existingItemIds.add(item.id);
            addedItems++;
          }
        });
        parsed.outfits.forEach((outfit) => {
          if (outfit && outfit.id && outfit.name && outfit.slots && !existingOutfitIds.has(outfit.id)) {
            state.outfits.push(outfit);
            existingOutfitIds.add(outfit.id);
            addedOutfits++;
          }
        });
        if (saveState()) {
          renderHome();
          renderWardrobe();
          renderOutfitBoard();
          showToast(`Restored +${addedItems} items and +${addedOutfits} outfits.`);
        }
      } catch (_err) {
        showToast("Could not parse backup JSON file.");
      }
    };
    reader.readAsText(file);
  }

  /* ------------------------------------------------------------------------
     Suggestions View
     ------------------------------------------------------------------------ */
  function parseHexRgb(hex) {
    const clean = (hex || "#c8bfb2").replace("#", "");
    const full =
      clean.length === 3 ? clean.split("").map((ch) => ch + ch).join("") : clean.padEnd(6, "0").slice(0, 6);
    const num = parseInt(full, 16);
    if (Number.isNaN(num)) return { r: 200, g: 191, b: 178 };
    return {
      r: (num >> 16) & 0xff,
      g: (num >> 8) & 0xff,
      b: num & 0xff,
    };
  }

  function colorLuminance(hex) {
    const { r, g, b } = parseHexRgb(hex);
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  }

  function hexToHsl(hex) {
    const rgb = parseHexRgb(hex);
    const r = rgb.r / 255;
    const g = rgb.g / 255;
    const b = rgb.b / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    const d = max - min;
    let h = 0;
    let s = 0;
    if (d > 0.001) {
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
      else if (max === g) h = ((b - r) / d + 2) / 6;
      else h = ((r - g) / d + 4) / 6;
    }
    return { h: h * 360, s, l };
  }

  function isNeutral(hex) {
    const { r, g, b } = parseHexRgb(hex);
    return Math.max(r, g, b) - Math.min(r, g, b) < 42;
  }

  function hueDistance(a, b) {
    const diff = Math.abs(a - b) % 360;
    return Math.min(diff, 360 - diff);
  }

  function evaluateColorHarmony(top, bottom, layer, shoe, acc) {
    const topHsl = hexToHsl(top.colorHex);
    const botHsl = hexToHsl(bottom.colorHex);
    const contrast = Math.abs(colorLuminance(top.colorHex) - colorLuminance(bottom.colorHex));
    const topNeutral = isNeutral(top.colorHex);
    const botNeutral = isNeutral(bottom.colorHex);
    const hDiff = hueDistance(topHsl.h, botHsl.h);

    let score = 0;
    let reason = `Pairs ${top.colorName.toLowerCase()} with ${bottom.colorName.toLowerCase()} from your wardrobe.`;

    if (topNeutral && botNeutral) {
      score += 0.65 + contrast * 0.6;
      reason = contrast > 0.3
        ? `${top.colorName} and ${bottom.colorName} create calm light–dark neutral contrast.`
        : `Tonal ${top.colorName.toLowerCase()} and ${bottom.colorName.toLowerCase()} neutrals keep the look effortless.`;
    } else if (topNeutral || botNeutral) {
      score += 0.72 + contrast * 0.55;
      const neutralPiece = topNeutral ? top : bottom;
      const colorPiece = topNeutral ? bottom : top;
      reason = `${neutralPiece.colorName} anchors ${colorPiece.colorName.toLowerCase()} for an easy, balanced palette.`;
    } else if (hDiff >= 145 && hDiff <= 215) {
      score += 0.85 + contrast * 0.35;
      reason = `${top.colorName} and ${bottom.colorName} form a crisp complementary color pairing.`;
    } else if (hDiff <= 42) {
      score += 0.78 + contrast * 0.4;
      reason = `${top.colorName} and ${bottom.colorName} sit in the same color family for a cohesive tonal look.`;
    } else if (hDiff >= 105 && hDiff <= 144) {
      score += 0.66 + contrast * 0.35;
      reason = `${top.colorName} and ${bottom.colorName} balance well with distinct contrast.`;
    } else {
      score += 0.35 + contrast * 0.3;
    }

    if (layer) {
      if (isNeutral(layer.colorHex)) score += 0.2;
      else if (hueDistance(hexToHsl(layer.colorHex).h, topHsl.h) <= 45) score += 0.16;
      else if (hueDistance(hexToHsl(layer.colorHex).h, botHsl.h) >= 145 && hueDistance(hexToHsl(layer.colorHex).h, botHsl.h) <= 215) score += 0.12;
    }
    if (shoe && isNeutral(shoe.colorHex)) score += 0.12;
    if (acc && isNeutral(acc.colorHex)) score += 0.08;

    return { score, reason };
  }

  function itemMatchesOccasion(item, filterOccasion) {
    if (filterOccasion === "All") return true;
    const occ = (item.occasion || "").toLowerCase();
    const target = filterOccasion.toLowerCase();
    if (occ === target) return true;
    if (target === "office") {
      return occ === "work" || occ === "smart casual" || occ === "formal";
    }
    if (target === "party") {
      return occ === "formal" || occ === "smart casual";
    }
    if (target === "festive/ethnic") {
      const note = `${item.name || ""} ${item.notes || ""}`.toLowerCase();
      return occ === "formal" || occ === "festive/ethnic" || /silk|velvet|embroider|kurta|saree|lehenga|sherwani|linen|blazer|gold|amber|emerald|maroon/.test(note) || (!isNeutral(item.colorHex) && colorLuminance(item.colorHex) < 0.62);
    }
    if (target === "travel") {
      const style = (item.style || "").toLowerCase();
      return occ === "casual" || occ === "active" || item.season === "All-Season" || style === "sneakers" || style === "bag" || style === "tee" || style === "coat";
    }
    return false;
  }

  function itemMatchesSeason(item, filterSeason) {
    if (filterSeason === "All") return true;
    const sea = item.season || "All-Season";
    if (filterSeason === "All-Season") return sea === "All-Season";
    return sea === filterSeason || sea === "All-Season";
  }

  function deriveOutfitOccasion(pieces, filterOccasion) {
    if (filterOccasion !== "All") return filterOccasion;
    const counts = new Map();
    pieces.forEach((p) => {
      if (!p || !p.occasion) return;
      counts.set(p.occasion, (counts.get(p.occasion) || 0) + 1);
    });
    let best = "Casual";
    let bestCount = -1;
    counts.forEach((count, occ) => {
      if (count > bestCount) {
        bestCount = count;
        best = occ;
      }
    });
    if (best === "Work") return "Office";
    return best;
  }

  function deriveOutfitSeason(pieces, filterSeason) {
    if (filterSeason !== "All") return filterSeason;
    const specific = pieces.find((p) => p && p.season && p.season !== "All-Season");
    return specific ? specific.season : "All-Season";
  }

  function suggestionKey(slots) {
    return CATEGORIES.map((cat) => slots[cat] || "-").join("|");
  }

  function seededHash(str, seed) {
    let h = (2166136261 ^ (seed * 16777619)) >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return (h >>> 0) / 4294967296;
  }

  function buildAllSuggestionCandidates() {
    const occasion = ui.suggestionOccasion;
    const season = ui.suggestionSeason;

    const allByCat = (cat) => state.items.filter((i) => i.category === cat);
    const topsAll = allByCat("Tops");
    const bottomsAll = allByCat("Bottoms");
    if (!topsAll.length || !bottomsAll.length) return [];

    const filteredPool = state.items.filter(
      (item) => itemMatchesOccasion(item, occasion) && itemMatchesSeason(item, season)
    );
    const pickPool = (cat) => {
      const strict = filteredPool.filter((i) => i.category === cat);
      return strict.length ? strict : allByCat(cat);
    };

    const tops = pickPool("Tops");
    const bottoms = pickPool("Bottoms");
    const outerwear = pickPool("Outerwear");
    const shoes = pickPool("Shoes");
    const accessories = pickPool("Accessories");

    // Build optional layers: allow null so outfits naturally vary between simple & layered
    const layerOpts = outerwear.length ? [null, ...outerwear] : [null];
    const shoeOpts = shoes.length ? shoes : [null];
    const accOpts = accessories.length ? [null, ...accessories] : [null];

    const titleBank = [
      "Balanced Contrast",
      "Effortless Everyday",
      "Refined Layering",
      "Tonal Pairing",
      "Polished Rotation",
      "Clean Silhouette",
      "Easy Off-Duty",
      "Warm Neutrals",
      "Structured Ease",
      "Modern Classic",
      "Quiet Confidence",
      "Weekend Edit",
    ];

    const candidates = [];
    const seen = new Set();

    // Limit raw cartesian explosion for very large wardrobes while keeping rich variety
    const topCap = tops.slice(0, 14);
    const botCap = bottoms.slice(0, 14);
    const layerCap = layerOpts.slice(0, 5);
    const shoeCap = shoeOpts.slice(0, 5);
    const accCap = accOpts.slice(0, 5);

    topCap.forEach((top) => {
      botCap.forEach((bottom) => {
        layerCap.forEach((layer) => {
          shoeCap.forEach((shoe) => {
            accCap.forEach((acc) => {
              const slots = {
                Tops: top.id,
                Bottoms: bottom.id,
                Outerwear: layer ? layer.id : null,
                Shoes: shoe ? shoe.id : null,
                Accessories: acc ? acc.id : null,
              };
              const key = suggestionKey(slots);
              if (seen.has(key)) return;
              seen.add(key);

              const pieces = [top, bottom, layer, shoe, acc].filter(Boolean);
              const harmony = evaluateColorHarmony(top, bottom, layer, shoe, acc);

              let matchScore = 0;
              pieces.forEach((p) => {
                if (itemMatchesOccasion(p, occasion)) matchScore += 0.35;
                if (itemMatchesSeason(p, season)) matchScore += 0.28;
                if (occasion !== "All" && (p.occasion || "").toLowerCase() === occasion.toLowerCase()) matchScore += 0.22;
                if (season !== "All" && p.season === season) matchScore += 0.16;
              });

              if ((season === "Autumn" || season === "Winter") && layer) matchScore += 0.25;
              if (season === "Summer" && !layer) matchScore += 0.2;
              if (occasion === "Office" && layer) matchScore += 0.2;
              if (occasion === "Travel" && shoe && shoe.style === "sneakers") matchScore += 0.25;
              if (occasion === "Travel" && acc && acc.style === "bag") matchScore += 0.2;

              const badge = deriveOutfitOccasion(pieces, occasion);
              const outfitSeason = deriveOutfitSeason(pieces, season);
              let reason = harmony.reason;
              if (layer && !reason.includes(layer.name) && season !== "Summer" && (season === "Autumn" || season === "Winter" || occasion === "Office" || occasion === "Travel")) {
                reason = `${reason} Finished with ${layer.name}.`;
              }

              candidates.push({
                key,
                topId: top.id,
                bottomId: bottom.id,
                score: harmony.score + matchScore,
                titleIndex: Math.floor(seededHash(key, 7) * titleBank.length),
                name: titleBank[Math.floor(seededHash(key, 7) * titleBank.length)],
                reason,
                badge,
                season: outfitSeason,
                slots,
                pieces,
              });
            });
          });
        });
      });
    });

    // Sort by quality score with gentle deterministic shuffle based on suggestionSeed
    candidates.sort((a, b) => {
      const jitterA = ui.suggestionSeed > 0 ? (seededHash(a.key, ui.suggestionSeed) - 0.5) * 1.15 : (seededHash(a.key, 1) - 0.5) * 0.22;
      const jitterB = ui.suggestionSeed > 0 ? (seededHash(b.key, ui.suggestionSeed) - 0.5) * 1.15 : (seededHash(b.key, 1) - 0.5) * 0.22;
      return (b.score + jitterB) - (a.score + jitterA);
    });

    return candidates;
  }

  function selectDiverseSuggestions(candidates, targetCount, avoidKeys) {
    const picked = [];
    const usedPairCounts = new Map();
    const usedLayerCounts = new Map();
    const usedShoeCounts = new Map();
    const usedAccCounts = new Map();
    const usedTitleSet = new Set();

    // Pass 1: avoid already-shown signatures AND diversify top+bottom pairs, layers, shoes, and accessories
    const addCandidate = (c, maxPairUse, maxOptUse, allowSeen) => {
      if (picked.length >= targetCount) return false;
      if (!allowSeen && avoidKeys.has(c.key)) return false;
      if (picked.some((p) => p.key === c.key)) return false;
      const pairKey = `${c.topId}|${c.bottomId}`;
      const used = usedPairCounts.get(pairKey) || 0;
      if (used >= maxPairUse) return false;
      const layerKey = c.slots.Outerwear || "none";
      const shoeKey = c.slots.Shoes || "none";
      const accKey = c.slots.Accessories || "none";
      if ((usedLayerCounts.get(layerKey) || 0) >= maxOptUse) return false;
      if ((usedShoeCounts.get(shoeKey) || 0) >= maxOptUse) return false;
      if ((usedAccCounts.get(accKey) || 0) >= maxOptUse) return false;
      usedPairCounts.set(pairKey, used + 1);
      usedLayerCounts.set(layerKey, (usedLayerCounts.get(layerKey) || 0) + 1);
      usedShoeCounts.set(shoeKey, (usedShoeCounts.get(shoeKey) || 0) + 1);
      usedAccCounts.set(accKey, (usedAccCounts.get(accKey) || 0) + 1);
      picked.push(c);
      return true;
    };

    candidates.forEach((c) => addCandidate(c, 1, 3, false));
    if (picked.length < targetCount) {
      candidates.forEach((c) => addCandidate(c, 1, 99, false));
    }
    if (picked.length < targetCount) {
      candidates.forEach((c) => addCandidate(c, 2, 99, false));
    }
    if (picked.length < targetCount) {
      candidates.forEach((c) => addCandidate(c, 4, 99, false));
    }
    // If unseen pool is exhausted, fill remaining with best distinct combos
    if (picked.length < targetCount) {
      candidates.forEach((c) => addCandidate(c, 1, 99, true));
    }
    if (picked.length < targetCount) {
      candidates.forEach((c) => addCandidate(c, 99, 99, true));
    }

    const titleBank = [
      "Balanced Contrast",
      "Effortless Everyday",
      "Refined Layering",
      "Tonal Pairing",
      "Polished Rotation",
      "Clean Silhouette",
      "Easy Off-Duty",
      "Warm Neutrals",
      "Structured Ease",
      "Modern Classic",
      "Quiet Confidence",
      "Weekend Edit",
    ];

    return picked.map((item, idx) => {
      let name = item.name;
      if (usedTitleSet.has(name)) {
        name = titleBank.find((t) => !usedTitleSet.has(t)) || titleBank[idx % titleBank.length];
      }
      usedTitleSet.add(name);
      return { ...item, name };
    });
  }

  function generateSuggestions(options = {}) {
    const forceFreshBatch = Boolean(options.shuffle);
    const appendMore = Boolean(options.append);
    const filterSig = `${ui.suggestionOccasion}::${ui.suggestionSeason}::${state.items.map((i) => i.id).join(",")}`;
    if (ui.suggestionCurrentKeySet !== filterSig) {
      ui.suggestionCurrentKeySet = filterSig;
      ui.suggestionShownKeys = new Set();
      ui.suggestionCurrentBatch = [];
      ui.suggestionVisibleCount = ui.suggestionPageSize;
    }

    const candidates = buildAllSuggestionCandidates();
    if (!candidates.length) {
      ui.suggestionCurrentBatch = [];
      return { items: [], totalAvailable: 0, hasMore: false, cycled: false };
    }

    const byKey = new Map(candidates.map((c) => [c.key, c]));
    let selected = [];
    let cycled = false;

    if (appendMore && ui.suggestionCurrentBatch.length > 0) {
      const kept = ui.suggestionCurrentBatch.map((k) => byKey.get(k)).filter(Boolean);
      const keptKeys = new Set(kept.map((c) => c.key));
      const needed = Math.max(0, Math.min(ui.suggestionVisibleCount, candidates.length) - kept.length);
      const avoid = new Set([...ui.suggestionShownKeys, ...keptKeys]);
      const extra = needed > 0 ? selectDiverseSuggestions(candidates, needed, avoid) : [];
      selected = [...kept];
      extra.forEach((c) => {
        if (!keptKeys.has(c.key)) {
          keptKeys.add(c.key);
          selected.push(c);
          ui.suggestionShownKeys.add(c.key);
        }
      });
    } else if (options.collapse && ui.suggestionCurrentBatch.length > 0) {
      selected = ui.suggestionCurrentBatch
        .slice(0, ui.suggestionPageSize)
        .map((k) => byKey.get(k))
        .filter(Boolean);
      if (selected.length === 0) {
        selected = selectDiverseSuggestions(candidates, Math.min(ui.suggestionPageSize, candidates.length), new Set());
      }
    } else {
      const targetCount = Math.min(ui.suggestionVisibleCount, candidates.length);
      let avoid = forceFreshBatch ? ui.suggestionShownKeys : new Set();

      if (forceFreshBatch) {
        const unseenCount = candidates.filter((c) => !ui.suggestionShownKeys.has(c.key)).length;
        if (unseenCount === 0 && candidates.length > 0) {
          ui.suggestionShownKeys = new Set();
          avoid = new Set();
          cycled = true;
        }
      }

      selected = selectDiverseSuggestions(candidates, targetCount, avoid);
      if (forceFreshBatch || ui.suggestionShownKeys.size === 0) {
        selected.forEach((s) => ui.suggestionShownKeys.add(s.key));
      }
    }

    ui.suggestionCurrentBatch = selected.map((s) => s.key);

    return {
      items: selected,
      totalAvailable: candidates.length,
      hasMore: selected.length < candidates.length,
      cycled,
    };
  }

  function syncSuggestionFilterUi() {
    const select = document.getElementById("suggestion-occasion");
    if (select && select.value !== ui.suggestionOccasion) {
      select.value = ui.suggestionOccasion;
    }
    document.querySelectorAll("[data-suggestion-occasion]").forEach((btn) => {
      const active = btn.dataset.suggestionOccasion === ui.suggestionOccasion;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
  }

  function renderSuggestions(options = {}) {
    const grid = document.getElementById("suggestions-grid");
    const countEl = document.getElementById("suggestions-count");
    const footerEl = document.getElementById("suggestions-footer");
    const showMoreBtn = document.getElementById("btn-show-more-suggestions");
    const showLessBtn = document.getElementById("btn-show-less-suggestions");
    const nudgeEl = document.getElementById("suggestions-nudge");
    if (!grid) return;

    syncSuggestionFilterUi();

    const result = generateSuggestions(options);
    const suggestions = result.items;

    if (options.shuffle && result.cycled && suggestions.length > 0) {
      showToast("You've seen all combos — starting a fresh round.");
    }

    if (suggestions.length === 0) {
      if (countEl) countEl.textContent = "";
      if (footerEl) footerEl.hidden = true;
      if (nudgeEl) nudgeEl.hidden = true;
      grid.innerHTML = `
        <div class="empty-state">
          <h3>Add a few more clothes to get more ideas</h3>
          <p>Add at least one top and one bottom from your wardrobe to unlock outfit suggestions.</p>
          <button type="button" class="btn btn-primary" data-open-add-modal>Add Clothing</button>
        </div>
      `;
      grid._latestSuggestions = [];
      return;
    }

    if (countEl) {
      countEl.textContent = `Showing ${suggestions.length} of ${result.totalAvailable} unique outfit${result.totalAvailable === 1 ? "" : "s"}`;
    }

    grid.innerHTML = suggestions
      .map(
        (s, idx) => `
        <article class="outfit-card">
          <div class="outfit-card-header">
            <div>
              <h3 class="outfit-card-title">${escapeHtml(s.name)}</h3>
              <p class="outfit-card-sub">${escapeHtml(s.reason)}</p>
            </div>
            <span class="badge-sage">${escapeHtml(s.badge)}</span>
          </div>
          <div class="outfit-collage">
            ${s.pieces
            .slice(0, 4)
            .map((item) => `<div class="mini-tile" title="${escapeAttr(item.name)}">${renderVisualHtml(item)}</div>`)
            .join("")}
          </div>
          <ul class="outfit-piece-list">
            ${s.pieces.map((item) => `<li class="tag">${escapeHtml(item.name)}</li>`).join("")}
          </ul>
          <div class="outfit-card-actions">
            <button type="button" class="btn btn-secondary btn-sm" data-open-suggestion="${idx}">Open in Board</button>
            <button type="button" class="btn btn-primary btn-sm" data-save-suggestion="${idx}">Save to Outfit Board</button>
          </div>
        </article>
      `
      )
      .join("");
    grid._latestSuggestions = suggestions;

    if (footerEl && showMoreBtn && showLessBtn) {
      const showMoreVisible = result.hasMore;
      const showLessVisible = suggestions.length > ui.suggestionPageSize;
      showMoreBtn.hidden = !showMoreVisible;
      showLessBtn.hidden = !showLessVisible;
      footerEl.hidden = !showMoreVisible && !showLessVisible;
      const remaining = Math.max(0, result.totalAvailable - suggestions.length);
      showMoreBtn.textContent = remaining > 0 ? `Show more (${Math.min(ui.suggestionPageSize, remaining)} more)` : "Show more";
    }

    if (nudgeEl) {
      if (result.totalAvailable < ui.suggestionPageSize) {
        nudgeEl.hidden = false;
        nudgeEl.innerHTML = `
          <div class="suggestions-nudge-card">
            <p>Add a few more clothes to get more ideas and fresh pairings.</p>
            <button type="button" class="btn btn-primary btn-sm" data-open-add-modal>Add Clothing</button>
          </div>
        `;
      } else {
        nudgeEl.hidden = true;
        nudgeEl.innerHTML = "";
      }
    }
  }

  /* ------------------------------------------------------------------------
     Phase 2: Authentication (Google OAuth only + Cloudflare Turnstile)
     ------------------------------------------------------------------------ */
  function getSupabase() {
    return window.closetOrbitSupabase || null;
  }

  function isSignedIn() {
    return Boolean(authState.user);
  }

  function setAuthError(message) {
    const el = document.getElementById("auth-error");
    if (!el) return;
    if (message) {
      el.textContent = message;
      el.hidden = false;
    } else {
      el.textContent = "";
      el.hidden = true;
    }
  }

  function updateGoogleButtonState() {
    const btn = document.getElementById("btn-google-signin");
    if (!btn) return;
    const cfg = window.closetOrbitConfig || {};
    const needsTurnstile = Boolean(cfg.turnstileSiteKey);
    const blockedByTurnstile = needsTurnstile && !authState.turnstileToken;
    btn.disabled = authState.authBusy || !cfg.configured || blockedByTurnstile;
  }

  function loadTurnstileScript() {
    if (window.turnstile && typeof window.turnstile.render === "function") {
      return Promise.resolve(true);
    }
    if (authState.turnstileScriptPromise) return authState.turnstileScriptPromise;
    authState.turnstileScriptPromise = new Promise((resolve) => {
      const existing = document.querySelector('script[data-turnstile-loader="true"]');
      if (existing) {
        existing.addEventListener("load", () => resolve(true), { once: true });
        existing.addEventListener("error", () => resolve(false), { once: true });
        return;
      }
      const script = document.createElement("script");
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.defer = true;
      script.dataset.turnstileLoader = "true";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.head.appendChild(script);
    });
    return authState.turnstileScriptPromise;
  }

  async function mountTurnstileIfConfigured() {
    const container = document.getElementById("turnstile-container");
    const status = document.getElementById("turnstile-status");
    const cfg = window.closetOrbitConfig || {};
    if (!container || !status) return;

    authState.turnstileToken = "";

    if (!cfg.turnstileSiteKey) {
      container.hidden = true;
      status.textContent = "Human check (Cloudflare Turnstile) activates once TURNSTILE_SITE_KEY is added to .env.";
      status.hidden = false;
      updateGoogleButtonState();
      return;
    }

    container.hidden = false;
    status.textContent = "Complete the human check below to continue with Google.";
    status.hidden = false;
    updateGoogleButtonState();

    const loaded = await loadTurnstileScript();
    if (!loaded || !window.turnstile || typeof window.turnstile.render !== "function") {
      status.textContent = "Could not load the human check. Please check your connection and try again.";
      updateGoogleButtonState();
      return;
    }

    if (authState.turnstileWidgetId !== null) {
      try {
        window.turnstile.reset(authState.turnstileWidgetId);
      } catch (_err) {
        authState.turnstileWidgetId = null;
      }
    }

    if (authState.turnstileWidgetId === null) {
      container.innerHTML = "";
      authState.turnstileWidgetId = window.turnstile.render(container, {
        sitekey: cfg.turnstileSiteKey,
        theme: "light",
        callback: (token) => {
          authState.turnstileToken = token || "";
          status.textContent = "Verified — you can continue with Google.";
          status.hidden = false;
          updateGoogleButtonState();
        },
        "expired-callback": () => {
          authState.turnstileToken = "";
          status.textContent = "Verification expired. Please complete the check again.";
          status.hidden = false;
          updateGoogleButtonState();
        },
        "error-callback": () => {
          authState.turnstileToken = "";
          status.textContent = "Human check failed to verify. Please try again.";
          status.hidden = false;
          updateGoogleButtonState();
        },
      });
    }
  }

  function renderAuthUi() {
    const signInBtn = document.getElementById("btn-nav-signin");
    const userMenu = document.getElementById("nav-user-menu");
    const avatarEl = document.getElementById("nav-user-avatar");
    const nameEl = document.getElementById("nav-user-name");
    if (!signInBtn || !userMenu) return;

    if (authState.user) {
      signInBtn.hidden = true;
      userMenu.hidden = false;
      const meta = authState.user.user_metadata || {};
      const displayName = meta.full_name || meta.name || authState.user.email || "Account";
      const avatarUrl = meta.avatar_url || meta.picture || "";
      if (nameEl) {
        nameEl.textContent = displayName;
        nameEl.title = authState.user.email || displayName;
      }
      if (avatarEl) {
        if (avatarUrl) {
          avatarEl.innerHTML = `<img src="${escapeAttr(avatarUrl)}" alt="" referrerpolicy="no-referrer" />`;
        } else {
          avatarEl.textContent = String(displayName).trim().charAt(0).toUpperCase() || "U";
        }
      }
    } else {
      signInBtn.hidden = false;
      userMenu.hidden = true;
    }
    updateGoogleButtonState();
  }

  function openAuthModal(subtitleText) {
    const modal = document.getElementById("auth-modal");
    const subtitle = document.getElementById("auth-modal-subtitle");
    if (!modal) return;
    closeMobileNav();
    if (subtitle && subtitleText) subtitle.textContent = subtitleText;
    setAuthError("");
    const cfg = window.closetOrbitConfig || {};
    if (!cfg.configured) {
      setAuthError("Supabase is not configured yet. Add SUPABASE_URL and SUPABASE_ANON_KEY to .env and regenerate env-config.js.");
    }
    modal.hidden = false;
    mountTurnstileIfConfigured();
    const btn = document.getElementById("btn-google-signin");
    if (btn && !btn.disabled) btn.focus();
  }

  function closeAuthModal() {
    const modal = document.getElementById("auth-modal");
    if (modal) modal.hidden = true;
    setAuthError("");
    authState.turnstileToken = "";
    if (window.turnstile && authState.turnstileWidgetId !== null) {
      try {
        window.turnstile.reset(authState.turnstileWidgetId);
      } catch (_err) {
        // Ignore widget reset error when hidden
      }
    }
  }

  function requireAuthForSave(actionLabel) {
    if (isSignedIn()) return true;
    showToast("Sign in to save.");
    openAuthModal(
      actionLabel
        ? `Sign in with Google to ${actionLabel}.`
        : "Sign in with Google to save your clothes, photos, and outfits."
    );
    return false;
  }

  function resetToHomeTop() {
    if (window.location.search || window.location.hash) {
      history.replaceState(null, "", window.location.pathname);
    }
    setActiveNavHighlight("home");
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    if (typeof updateHomeScrollScene === "function") updateHomeScrollScene();
  }

  async function signInWithGoogle() {
    const client = getSupabase();
    const cfg = window.closetOrbitConfig || {};
    if (!client || !cfg.configured) {
      setAuthError("Supabase is not configured yet.");
      return;
    }
    if (cfg.turnstileSiteKey && !authState.turnstileToken) {
      setAuthError("Please complete the human check first.");
      return;
    }

    authState.authBusy = true;
    setAuthError("");
    updateGoogleButtonState();

    try {
      const redirectTo = window.location.origin + window.location.pathname;
      const { error } = await client.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          queryParams: { prompt: "select_account" },
        },
      });
      if (error) {
        setAuthError(error.message || "Could not start Google sign-in. Please try again.");
        authState.authBusy = false;
        authState.turnstileToken = "";
        if (window.turnstile && authState.turnstileWidgetId !== null) {
          try {
            window.turnstile.reset(authState.turnstileWidgetId);
          } catch (_err) {
            // ignore
          }
        }
        updateGoogleButtonState();
      }
    } catch (_err) {
      setAuthError("Could not reach Google sign-in. Check your internet connection and try again.");
      authState.authBusy = false;
      updateGoogleButtonState();
    }
  }

  async function signOutUser() {
    const client = getSupabase();
    closeMobileNav();
    if (client) {
      try {
        await client.auth.signOut();
      } catch (_err) {
        showToast("Could not sign out right now. Please try again.");
        return;
      }
    }
    authState.session = null;
    authState.user = null;
    renderAuthUi();
    restoreBrowserPreviewState();
    resetToHomeTop();
    showToast("Signed out.");
  }

  async function initAuth() {
    const client = getSupabase();
    renderAuthUi();
    if (!client) return;

    const hadAuthCallback =
      /[?&](code|error|error_description)=/.test(window.location.search) ||
      /access_token=|refresh_token=|error_description=/.test(window.location.hash);

    try {
      const { data, error } = await client.auth.getSession();
      if (!error && data && data.session) {
        authState.session = data.session;
        authState.user = data.session.user || null;
      } else {
        authState.session = null;
        authState.user = null;
      }
    } catch (_err) {
      authState.session = null;
      authState.user = null;
    }

    renderAuthUi();
    if (authState.user) {
      await loadAccountData();
    } else {
      updateCloudStatusBanner();
      updateBrowserImportBanner();
    }
    if (hadAuthCallback) {
      resetToHomeTop();
    }

    client.auth.onAuthStateChange((event, session) => {
      const prevUserId = authState.user ? authState.user.id : null;
      authState.session = session || null;
      authState.user = session ? session.user || null : null;
      renderAuthUi();
      if (event === "SIGNED_IN" && authState.user) {
        closeAuthModal();
        if (authState.user.id !== authState.cloudLoadedUserId) {
          loadAccountData();
        }
        if (hadAuthCallback || window.location.search || window.location.hash) {
          resetToHomeTop();
        }
      } else if (event === "SIGNED_OUT") {
        if (prevUserId) restoreBrowserPreviewState();
        resetToHomeTop();
      }
    });
  }

  /* ------------------------------------------------------------------------
     Phase 3: Cloud Sync (Supabase DB + Private Storage + Browser Import)
     ------------------------------------------------------------------------ */
  const PHOTO_BUCKET = "wardrobe-photos";

  function importDismissKey(userId) {
    return `closet-orbit-import-done:${userId}`;
  }

  function isOfflineError(err) {
    if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
    const msg = String((err && (err.message || err.error_description || err)) || "");
    return /failed to fetch|networkerror|network request failed|load failed|fetch error|offline/i.test(msg);
  }

  function formatCloudError(err, fallback = "Something went wrong. Please try again.") {
    if (isOfflineError(err)) {
      return "No internet connection. Please check your connection and try again — nothing you typed was lost.";
    }
    const msg = String((err && (err.message || err.details)) || "").trim();
    if (/limit reached/i.test(msg)) return msg;
    if (/row-level security|permission denied/i.test(msg)) {
      return "Your session does not have permission for that action. Please sign in again.";
    }
    return msg || fallback;
  }

  function setAddFormError(msg) {
    const el = document.getElementById("add-form-error");
    if (!el) return;
    if (msg) {
      el.textContent = msg;
      el.hidden = false;
    } else {
      el.textContent = "";
      el.hidden = true;
    }
  }

  function updateCloudStatusBanner() {
    const banner = document.getElementById("cloud-status-banner");
    const text = document.getElementById("cloud-status-text");
    const retryBtn = document.getElementById("btn-cloud-retry");
    if (!banner || !text || !retryBtn) return;

    if (!isSignedIn()) {
      banner.hidden = true;
      banner.classList.remove("is-error");
      return;
    }

    if (authState.cloudLoading) {
      banner.hidden = false;
      banner.classList.remove("is-error");
      text.textContent = "Loading your wardrobe from your account…";
      retryBtn.hidden = true;
    } else if (authState.cloudError) {
      banner.hidden = false;
      banner.classList.add("is-error");
      text.textContent = authState.cloudError;
      retryBtn.hidden = false;
    } else {
      banner.hidden = true;
      banner.classList.remove("is-error");
    }
  }

  function shouldShowBrowserImportBanner() {
    if (!isSignedIn() || authState.cloudLoading || !authState.browserHasSavedCopy) return false;
    const itemsLen = authState.browserBackup.items.length;
    const outfitsLen = authState.browserBackup.outfits.length;
    if (itemsLen === 0 && outfitsLen === 0) return false;
    try {
      if (localStorage.getItem(importDismissKey(authState.user.id)) === "1") return false;
    } catch (_err) {
      // ignore storage read issue
    }
    return true;
  }

  function updateBrowserImportBanner() {
    const banner = document.getElementById("browser-import-banner");
    const text = document.getElementById("browser-import-banner-text");
    if (!banner || !text) return;
    if (!shouldShowBrowserImportBanner()) {
      banner.hidden = true;
      return;
    }
    const iCount = authState.browserBackup.items.length;
    const oCount = authState.browserBackup.outfits.length;
    text.textContent = `We found ${iCount} ${iCount === 1 ? "item" : "items"} and ${oCount} ${oCount === 1 ? "outfit" : "outfits"} saved in this browser.`;
    banner.hidden = false;
  }

  function dataUrlToBlob(dataUrl) {
    const parts = String(dataUrl || "").split(",");
    if (parts.length !== 2) return null;
    const mimeMatch = parts[0].match(/data:([^;]+);base64/i);
    if (!mimeMatch) return null;
    let mime = mimeMatch[1].toLowerCase();
    if (mime === "image/jpg") mime = "image/jpeg";
    const bin = atob(parts[1]);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }

  function extensionForMime(mime) {
    if (mime === "image/png") return "png";
    if (mime === "image/webp") return "webp";
    return "jpg";
  }

  function dbRowToItem(row, signedUrl = "") {
    return {
      id: row.id,
      name: row.name,
      category: row.category,
      style: row.style || "",
      colorName: row.color_name,
      colorHex: row.color_hex || "#d8cfc2",
      season: row.season || "All-Season",
      occasion: row.occasion || "Casual",
      notes: row.notes || "",
      imagePath: row.image_path || "",
      image: signedUrl || "",
    };
  }

  function itemToDbRow(item, userId, imagePath) {
    return {
      id: item.id,
      user_id: userId,
      name: String(item.name || "").trim().slice(0, 80),
      category: CATEGORIES.includes(item.category) ? item.category : "Tops",
      style: String(item.style || "").slice(0, 40),
      color_name: String(item.colorName || "Neutral").trim().slice(0, 40),
      color_hex: /^#[0-9A-Fa-f]{6}$/.test(item.colorHex || "") ? item.colorHex : "#d8cfc2",
      season: ["All-Season", "Spring", "Summer", "Autumn", "Winter"].includes(item.season) ? item.season : "All-Season",
      occasion: ["Casual", "Smart Casual", "Work", "Formal", "Active", "Office", "Party", "Festive/Ethnic", "Travel"].includes(item.occasion) ? item.occasion : "Casual",
      notes: String(item.notes || "").slice(0, 160),
      image_path: imagePath || "",
    };
  }

  async function cloudUploadPhoto(itemId, dataUrl) {
    const client = getSupabase();
    if (!client || !authState.user) throw new Error("Sign in to save.");
    const blob = dataUrlToBlob(dataUrl);
    if (!blob) throw new Error("Could not process photo data.");
    if (!["image/jpeg", "image/png", "image/webp"].includes(blob.type)) {
      throw new Error("Only JPG, PNG, and WebP photos are allowed.");
    }
    const ext = extensionForMime(blob.type);
    const path = `${authState.user.id}/${itemId}.${ext}`;
    const { error } = await client.storage.from(PHOTO_BUCKET).upload(path, blob, {
      contentType: blob.type,
      upsert: true,
    });
    if (error) throw error;

    const { data: signedData } = await client.storage.from(PHOTO_BUCKET).createSignedUrl(path, 3600);
    const signedUrl = signedData && signedData.signedUrl ? signedData.signedUrl : "";
    if (signedUrl) authState.signedUrlCache.set(path, signedUrl);
    return { path, signedUrl };
  }

  async function cloudRemovePhoto(path) {
    const client = getSupabase();
    if (!client || !path) return;
    try {
      await client.storage.from(PHOTO_BUCKET).remove([path]);
      authState.signedUrlCache.delete(path);
    } catch (_err) {
      // Best-effort storage cleanup
    }
  }

  async function loadAccountData() {
    const client = getSupabase();
    if (!client || !authState.user) return;
    const userId = authState.user.id;

    authState.cloudLoading = true;
    authState.cloudError = "";
    updateCloudStatusBanner();
    updateBrowserImportBanner();

    try {
      const [itemsRes, outfitsRes] = await Promise.all([
        client
          .from("clothing_items")
          .select("id,name,category,style,color_name,color_hex,season,occasion,notes,image_path,created_at")
          .eq("user_id", userId)
          .order("created_at", { ascending: false }),
        client
          .from("outfits")
          .select("id,name,slots,created_at")
          .eq("user_id", userId)
          .order("created_at", { ascending: false }),
      ]);

      if (itemsRes.error) throw itemsRes.error;
      if (outfitsRes.error) throw outfitsRes.error;

      const rawItems = itemsRes.data || [];
      const rawOutfits = outfitsRes.data || [];

      const paths = [...new Set(rawItems.map((r) => r.image_path).filter(Boolean))];
      authState.signedUrlCache.clear();
      if (paths.length > 0) {
        const { data: signedList, error: signErr } = await client.storage
          .from(PHOTO_BUCKET)
          .createSignedUrls(paths, 3600);
        if (!signErr && Array.isArray(signedList)) {
          signedList.forEach((entry) => {
            if (entry && entry.path && entry.signedUrl) {
              authState.signedUrlCache.set(entry.path, entry.signedUrl);
            }
          });
        }
      }

      state = {
        items: rawItems.map((r) => dbRowToItem(r, r.image_path ? authState.signedUrlCache.get(r.image_path) || "" : "")),
        outfits: rawOutfits.map((r) => ({ id: r.id, name: r.name, slots: r.slots && typeof r.slots === "object" ? r.slots : {} })),
      };
      authState.cloudLoadedUserId = userId;
      authState.cloudLoading = false;
      authState.cloudError = "";
      renderAllSections();
      updateCloudStatusBanner();
      updateBrowserImportBanner();
    } catch (err) {
      authState.cloudLoading = false;
      authState.cloudError = formatCloudError(err, "Could not load your wardrobe from the cloud.");
      updateCloudStatusBanner();
      updateBrowserImportBanner();
    }
  }

  function restoreBrowserPreviewState() {
    authState.cloudLoading = false;
    authState.cloudError = "";
    authState.cloudLoadedUserId = null;
    authState.signedUrlCache.clear();
    if (authState.browserHasSavedCopy) {
      state = {
        items: authState.browserBackup.items.map((item) => ({ ...item })),
        outfits: authState.browserBackup.outfits.map((outfit) => ({ ...outfit, slots: { ...(outfit.slots || {}) } })),
      };
    } else {
      state = { items: DEFAULT_ITEMS.slice(), outfits: DEFAULT_OUTFITS.slice() };
    }
    renderAllSections();
    updateCloudStatusBanner();
    updateBrowserImportBanner();
  }

  function openBrowserImportModal() {
    const modal = document.getElementById("import-browser-modal");
    const summary = document.getElementById("import-browser-summary");
    const checkbox = document.getElementById("import-delete-local-checkbox");
    const status = document.getElementById("import-browser-status");
    const errEl = document.getElementById("import-browser-error");
    if (!modal || !summary) return;
    const iCount = authState.browserBackup.items.length;
    const oCount = authState.browserBackup.outfits.length;
    summary.textContent = `This will copy ${iCount} ${iCount === 1 ? "clothing item" : "clothing items"} (with photos) and ${oCount} ${oCount === 1 ? "outfit" : "outfits"} from this browser into your account. Existing cloud items will be kept.`;
    if (checkbox) checkbox.checked = false;
    if (status) {
      status.textContent = "";
      status.hidden = true;
    }
    if (errEl) {
      errEl.textContent = "";
      errEl.hidden = true;
    }
    modal.hidden = false;
  }

  function closeBrowserImportModal() {
    const modal = document.getElementById("import-browser-modal");
    if (modal) modal.hidden = true;
  }

  async function clearBrowserCopy() {
    try {
      await idbDelete(STORAGE_KEY);
    } catch (_err) {
      // ignore
    }
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (_err) {
      // ignore
    }
    authState.browserBackup = { items: [], outfits: [] };
    authState.browserHasSavedCopy = false;
  }

  async function runBrowserImportToCloud() {
    const client = getSupabase();
    if (!client || !authState.user) return;

    const confirmBtn = document.getElementById("btn-confirm-browser-import");
    const cancelBtn = document.getElementById("btn-cancel-browser-import");
    const checkbox = document.getElementById("import-delete-local-checkbox");
    const status = document.getElementById("import-browser-status");
    const errEl = document.getElementById("import-browser-error");
    const shouldDeleteLocal = Boolean(checkbox && checkbox.checked);

    const setErr = (m) => {
      if (!errEl) return;
      errEl.textContent = m;
      errEl.hidden = !m;
    };
    setErr("");
    if (status) {
      status.textContent = "Copying your wardrobe to your account…";
      status.hidden = false;
    }
    if (confirmBtn) confirmBtn.disabled = true;
    if (cancelBtn) cancelBtn.disabled = true;

    const userId = authState.user.id;
    const existingItemIds = new Set(state.items.map((i) => i.id));
    const existingOutfitIds = new Set(state.outfits.map((o) => o.id));
    let importedItems = 0;
    let importedOutfits = 0;

    try {
      for (const item of authState.browserBackup.items) {
        if (!item || !item.id || existingItemIds.has(item.id)) continue;
        let imagePath = "";
        if (item.image && String(item.image).startsWith("data:image/")) {
          const uploaded = await cloudUploadPhoto(item.id, item.image);
          imagePath = uploaded.path;
        }
        const row = itemToDbRow(item, userId, imagePath);
        const { error } = await client.from("clothing_items").upsert(row, { onConflict: "user_id,id" });
        if (error) throw error;
        existingItemIds.add(item.id);
        importedItems++;
        if (status) status.textContent = `Imported ${importedItems} item${importedItems === 1 ? "" : "s"}…`;
      }

      for (const outfit of authState.browserBackup.outfits) {
        if (!outfit || !outfit.id || existingOutfitIds.has(outfit.id)) continue;
        const { error } = await client.from("outfits").upsert(
          {
            id: outfit.id,
            user_id: userId,
            name: String(outfit.name || "Saved Outfit").trim().slice(0, 80),
            slots: outfit.slots && typeof outfit.slots === "object" ? outfit.slots : {},
          },
          { onConflict: "user_id,id" }
        );
        if (error) throw error;
        existingOutfitIds.add(outfit.id);
        importedOutfits++;
      }

      try {
        localStorage.setItem(importDismissKey(userId), "1");
      } catch (_err) {
        // ignore
      }
      if (shouldDeleteLocal) {
        await clearBrowserCopy();
      }
      await loadAccountData();
      closeBrowserImportModal();
      showToast(
        shouldDeleteLocal
          ? `Imported ${importedItems} items & ${importedOutfits} outfits and cleared browser copy.`
          : `Imported ${importedItems} items & ${importedOutfits} outfits to your account.`
      );
    } catch (err) {
      setErr(formatCloudError(err, "Import stopped before finishing. Your browser copy was NOT deleted."));
      if (status) status.hidden = true;
    } finally {
      if (confirmBtn) confirmBtn.disabled = false;
      if (cancelBtn) cancelBtn.disabled = false;
    }
  }

  async function importBackupToCloud(parsed) {
    const client = getSupabase();
    if (!client || !authState.user) return;
    const userId = authState.user.id;
    const existingItemIds = new Set(state.items.map((i) => i.id));
    const existingOutfitIds = new Set(state.outfits.map((o) => o.id));
    let addedItems = 0;
    let addedOutfits = 0;

    try {
      for (const item of parsed.items) {
        if (!item || !item.id || !item.name || !item.category || existingItemIds.has(item.id)) continue;
        let imagePath = "";
        if (item.image && String(item.image).startsWith("data:image/")) {
          const uploaded = await cloudUploadPhoto(item.id, item.image);
          imagePath = uploaded.path;
        }
        const { error } = await client
          .from("clothing_items")
          .upsert(itemToDbRow(item, userId, imagePath), { onConflict: "user_id,id" });
        if (error) throw error;
        existingItemIds.add(item.id);
        addedItems++;
      }
      for (const outfit of parsed.outfits) {
        if (!outfit || !outfit.id || !outfit.name || !outfit.slots || existingOutfitIds.has(outfit.id)) continue;
        const { error } = await client.from("outfits").upsert(
          {
            id: outfit.id,
            user_id: userId,
            name: String(outfit.name).trim().slice(0, 80),
            slots: outfit.slots,
          },
          { onConflict: "user_id,id" }
        );
        if (error) throw error;
        existingOutfitIds.add(outfit.id);
        addedOutfits++;
      }
      await loadAccountData();
      showToast(`Restored +${addedItems} items and +${addedOutfits} outfits to your account.`);
    } catch (err) {
      showToast(formatCloudError(err, "Could not restore backup to your account."));
    }
  }

  /* ------------------------------------------------------------------------
     Add / Edit Modal & Live Camera
     ------------------------------------------------------------------------ */
  function syncStyleSelect(category, selectedStyle = "") {
    const select = document.getElementById("item-style");
    const opts = STYLE_OPTIONS[category] || STYLE_OPTIONS.Tops;
    select.innerHTML = opts.map((o) => `<option value="${escapeAttr(o.value)}">${escapeHtml(o.label)}</option>`).join("");
    if (selectedStyle && opts.some((o) => o.value === selectedStyle)) select.value = selectedStyle;
  }

  function openAddModal({ defaultCategory = "Tops", editItem = null } = {}) {
    const modal = document.getElementById("add-modal");
    const titleEl = document.getElementById("add-modal-title");
    const submitEl = document.getElementById("save-item-submit");
    document.getElementById("add-clothing-form").reset();

    if (editItem) {
      ui.editingItemId = editItem.id;
      titleEl.textContent = "Edit Clothing";
      submitEl.textContent = "Save Changes";
      document.getElementById("item-name").value = editItem.name;
      document.getElementById("item-category").value = editItem.category;
      syncStyleSelect(editItem.category, editItem.style);
      document.getElementById("item-color-name").value = editItem.colorName;
      document.getElementById("item-color-hex").value = editItem.colorHex || "#d8cfc2";
      document.getElementById("item-color-hex-label").textContent = (editItem.colorHex || "#D8CFC2").toUpperCase();
      document.getElementById("item-season").value = editItem.season || "All-Season";
      document.getElementById("item-occasion").value = editItem.occasion || "Casual";
      document.getElementById("item-notes").value = editItem.notes || "";
      setModalPhotoPreview(editItem.image || "");
    } else {
      ui.editingItemId = null;
      titleEl.textContent = "Add Clothing";
      submitEl.textContent = "Save to Wardrobe";
      const cat = CATEGORIES.includes(defaultCategory) ? defaultCategory : "Tops";
      document.getElementById("item-category").value = cat;
      syncStyleSelect(cat);
      document.getElementById("item-color-hex").value = "#d8cfc2";
      document.getElementById("item-color-hex-label").textContent = "#D8CFC2";
      setModalPhotoPreview("");
    }

    setAddFormError("");
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    setTimeout(() => document.getElementById("item-name").focus(), 20);
  }

  function closeAddModal() {
    document.getElementById("add-modal").hidden = true;
    document.body.style.overflow = "";
    ui.editingItemId = null;
    setAddFormError("");
    clearModalPhoto();
  }

  function setModalPhotoPreview(dataUrl) {
    ui.uploadedImageData = dataUrl || "";
    const preview = document.getElementById("photo-preview");
    const clearBtn = document.getElementById("clear-photo-btn");
    if (ui.uploadedImageData) {
      preview.innerHTML = `<img src="${escapeAttr(ui.uploadedImageData)}" alt="Preview" />`;
      preview.hidden = false;
      clearBtn.hidden = false;
    } else {
      preview.innerHTML = "";
      preview.hidden = true;
      clearBtn.hidden = true;
    }
  }

  function clearModalPhoto() {
    document.getElementById("item-photo").value = "";
    setModalPhotoPreview("");
  }

  function openCameraModal() {
    const modal = document.getElementById("camera-modal");
    const video = document.getElementById("camera-video");
    const previewImg = document.getElementById("camera-preview-img");
    const status = document.getElementById("camera-status");
    const statusText = document.getElementById("camera-status-text");
    const captureBtn = document.getElementById("btn-capture-photo");

    ui.capturedImageData = "";
    video.hidden = false;
    previewImg.hidden = true;
    document.getElementById("camera-live-controls").hidden = false;
    document.getElementById("camera-review-controls").hidden = true;
    captureBtn.disabled = true;
    status.hidden = false;
    statusText.textContent = "Requesting camera permission…";
    modal.hidden = false;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      statusText.textContent = "Camera unavailable in this browser or context. Use file upload or serve over localhost/HTTPS.";
      return;
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" }, audio: false })
      .then((stream) => {
        if (modal.hidden) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        ui.cameraStream = stream;
        video.srcObject = stream;
        video.onloadedmetadata = () => {
          video.play().catch(() => { });
          status.hidden = true;
          captureBtn.disabled = false;
        };
      })
      .catch((err) => {
        const name = err?.name || "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          statusText.textContent = "Camera permission denied. Allow access in browser settings or upload a photo instead.";
        } else {
          statusText.textContent = "Could not start the camera. You can upload a photo instead.";
        }
      });
  }

  function stopCameraStream() {
    if (ui.cameraStream) {
      ui.cameraStream.getTracks().forEach((t) => t.stop());
      ui.cameraStream = null;
    }
    const video = document.getElementById("camera-video");
    if (video) video.srcObject = null;
  }

  function closeCameraModal() {
    stopCameraStream();
    document.getElementById("camera-modal").hidden = true;
    ui.capturedImageData = "";
  }

  /* ------------------------------------------------------------------------
     Event Wiring
     ------------------------------------------------------------------------ */
  function bindEvents() {
    document.addEventListener("click", (e) => {
      const routeLink = e.target.closest("[data-route]");
      if (routeLink) {
        e.preventDefault();
        setRoute(routeLink.dataset.route);
        return;
      }

      const openModalBtn = e.target.closest("[data-open-add-modal]");
      if (openModalBtn) {
        if (!requireAuthForSave("add clothing")) return;
        if (!checkClothingItemLimit().ok) return;
        openAddModal({ defaultCategory: openModalBtn.dataset.defaultCat || "Tops" });
        return;
      }

      const filterChip = e.target.closest("[data-filter-cat]");
      if (filterChip) {
        ui.wardrobeCategory = filterChip.dataset.filterCat;
        renderWardrobe();
        return;
      }

      if (e.target.id === "btn-reset-filters") {
        ui.wardrobeCategory = "All";
        ui.wardrobeSeason = "All";
        ui.wardrobeSearch = "";
        document.getElementById("wardrobe-search").value = "";
        document.getElementById("season-filter").value = "All";
        renderWardrobe();
        return;
      }

      if (e.target.id === "btn-load-samples") {
        if (!requireAuthForSave("load sample items")) return;
        const client = getSupabase();
        if (client && authState.user) {
          e.target.disabled = true;
          (async () => {
            try {
              const rows = DEFAULT_ITEMS.map((item) => itemToDbRow(item, authState.user.id, ""));
              const { error } = await client.from("clothing_items").upsert(rows, { onConflict: "user_id,id" });
              if (error) throw error;
              const outfitRows = DEFAULT_OUTFITS.map((o) => ({
                id: o.id,
                user_id: authState.user.id,
                name: o.name,
                slots: o.slots,
              }));
              const { error: oErr } = await client.from("outfits").upsert(outfitRows, { onConflict: "user_id,id" });
              if (oErr) throw oErr;
              await loadAccountData();
              showToast("Sample wardrobe loaded into your account.");
            } catch (err) {
              showToast(formatCloudError(err, "Could not load sample items."));
            } finally {
              e.target.disabled = false;
            }
          })();
          return;
        }
        state.items = DEFAULT_ITEMS.slice();
        state.outfits = DEFAULT_OUTFITS.slice();
        saveState();
        renderHome();
        renderWardrobe();
        showToast("Sample wardrobe loaded.");
        return;
      }

      const previewBtn = e.target.closest("[data-preview-item]");
      if (previewBtn) {
        const item = getItemById(previewBtn.dataset.previewItem);
        if (item) {
          ui.boardSelection[item.category] = item.id;
          ui.activeBoardSlot = item.category;
          setRoute("outfit-board");
          showToast(`${item.name} placed on Outfit Board.`);
        }
        return;
      }

      const sendToBoardBtn = e.target.closest("[data-send-to-board]");
      if (sendToBoardBtn) {
        const item = getItemById(sendToBoardBtn.dataset.sendToBoard);
        if (item) {
          ui.boardSelection[item.category] = item.id;
          ui.activeBoardSlot = item.category;
          setRoute("outfit-board");
          showToast(`${item.name} placed on Outfit Board.`);
        }
        return;
      }

      const editBtn = e.target.closest("[data-edit-item]");
      if (editBtn) {
        if (!requireAuthForSave("edit items")) return;
        const item = getItemById(editBtn.dataset.editItem);
        if (item) openAddModal({ editItem: item });
        return;
      }

      const deleteItemBtn = e.target.closest("[data-delete-item]");
      if (deleteItemBtn) {
        if (!requireAuthForSave("delete items")) return;
        const id = deleteItemBtn.dataset.deleteItem;
        const item = getItemById(id);
        const client = getSupabase();
        if (client && authState.user) {
          deleteItemBtn.disabled = true;
          (async () => {
            try {
              const { error } = await client
                .from("clothing_items")
                .delete()
                .eq("user_id", authState.user.id)
                .eq("id", id);
              if (error) throw error;
              if (item && item.imagePath) await cloudRemovePhoto(item.imagePath);
              state.items = state.items.filter((i) => i.id !== id);
              CATEGORIES.forEach((cat) => {
                if (ui.boardSelection[cat] === id) ui.boardSelection[cat] = null;
              });
              MANNEQUIN_SLOTS.forEach(({ category }) => {
                if (ui.mannequinPreview[category] === id) ui.mannequinPreview[category] = null;
              });
              state.outfits.forEach((outfit) => {
                CATEGORIES.forEach((cat) => {
                  if (outfit.slots[cat] === id) outfit.slots[cat] = null;
                });
              });
              renderWardrobe();
              renderOutfitBoard();
              renderHome();
              showToast(item ? `Removed ${item.name}.` : "Item removed.");
            } catch (err) {
              deleteItemBtn.disabled = false;
              showToast(formatCloudError(err, "Could not delete item."));
            }
          })();
          return;
        }
        state.items = state.items.filter((i) => i.id !== id);
        CATEGORIES.forEach((cat) => {
          if (ui.boardSelection[cat] === id) ui.boardSelection[cat] = null;
        });
        MANNEQUIN_SLOTS.forEach(({ category }) => {
          if (ui.mannequinPreview[category] === id) ui.mannequinPreview[category] = null;
        });
        state.outfits.forEach((outfit) => {
          CATEGORIES.forEach((cat) => {
            if (outfit.slots[cat] === id) outfit.slots[cat] = null;
          });
        });
        saveState();
        renderWardrobe();
        renderHome();
        showToast(item ? `Removed ${item.name}.` : "Item removed.");
        return;
      }

      const clearSlotBtn = e.target.closest("[data-slot-clear]");
      if (clearSlotBtn) {
        e.stopPropagation();
        ui.boardSelection[clearSlotBtn.dataset.slotClear] = null;
        renderOutfitBoard();
        return;
      }

      const slotSelect = e.target.closest("[data-slot-select]");
      if (slotSelect) {
        ui.activeBoardSlot = slotSelect.dataset.slotSelect;
        renderOutfitBoard();
        return;
      }

      const pickItem = e.target.closest("[data-pick-item]");
      if (pickItem) {
        const item = getItemById(pickItem.dataset.pickItem);
        if (item) {
          ui.boardSelection[item.category] = item.id;
          renderOutfitBoard();
        }
        return;
      }

      const loadOutfitBtn = e.target.closest("[data-load-outfit]");
      if (loadOutfitBtn) {
        const outfit = state.outfits.find((o) => o.id === loadOutfitBtn.dataset.loadOutfit);
        if (outfit) {
          CATEGORIES.forEach((cat) => {
            const id = outfit.slots[cat];
            ui.boardSelection[cat] = id && getItemById(id) ? id : null;
          });
          document.getElementById("outfit-name-input").value = outfit.name;
          renderOutfitBoard();
          showToast(`Loaded "${outfit.name}".`);
        }
        return;
      }

      const previewOutfitBtn = e.target.closest("[data-preview-outfit]");
      if (previewOutfitBtn) {
        const outfit = state.outfits.find((o) => o.id === previewOutfitBtn.dataset.previewOutfit);
        if (outfit) {
          CATEGORIES.forEach((cat) => {
            const id = outfit.slots[cat];
            ui.boardSelection[cat] = id && getItemById(id) ? id : null;
          });
          document.getElementById("outfit-name-input").value = outfit.name;
          renderOutfitBoard();
          document.getElementById("board-heading")?.scrollIntoView({ behavior: "smooth", block: "start" });
          showToast(`Loaded "${outfit.name}" on Outfit Board.`);
        }
        return;
      }

      const deleteOutfitBtn = e.target.closest("[data-delete-outfit]");
      if (deleteOutfitBtn) {
        if (!requireAuthForSave("delete saved outfits")) return;
        const outfitId = deleteOutfitBtn.dataset.deleteOutfit;
        const client = getSupabase();
        if (client && authState.user) {
          deleteOutfitBtn.disabled = true;
          (async () => {
            try {
              const { error } = await client
                .from("outfits")
                .delete()
                .eq("user_id", authState.user.id)
                .eq("id", outfitId);
              if (error) throw error;
              state.outfits = state.outfits.filter((o) => o.id !== outfitId);
              renderSavedOutfits();
              renderHome();
              showToast("Saved outfit deleted.");
            } catch (err) {
              deleteOutfitBtn.disabled = false;
              showToast(formatCloudError(err, "Could not delete outfit."));
            }
          })();
          return;
        }
        state.outfits = state.outfits.filter((o) => o.id !== outfitId);
        saveState();
        renderSavedOutfits();
        renderHome();
        showToast("Saved outfit deleted.");
        return;
      }

      const openSuggestionBtn = e.target.closest("[data-open-suggestion]");
      if (openSuggestionBtn) {
        const list = document.getElementById("suggestions-grid")._latestSuggestions || [];
        const s = list[Number(openSuggestionBtn.dataset.openSuggestion)];
        if (s) {
          CATEGORIES.forEach((cat) => {
            ui.boardSelection[cat] = s.slots[cat] || null;
          });
          setRoute("outfit-board");
          document.getElementById("outfit-name-input").value = `${s.name} Look`;
          showToast("Suggestion loaded on Outfit Board.");
        }
        return;
      }

      const saveSuggestionBtn = e.target.closest("[data-save-suggestion]");
      if (saveSuggestionBtn) {
        if (!requireAuthForSave("save outfits to your board")) return;
        if (!checkOutfitLimit().ok) return;
        if (!enforceRateLimitOrToast("save", RATE_LIMIT_SAVES_PER_MIN, "saves").ok) return;
        const list = document.getElementById("suggestions-grid")._latestSuggestions || [];
        const s = list[Number(saveSuggestionBtn.dataset.saveSuggestion)];
        if (s) {
          const newOutfit = { id: uid("outfit"), name: `${s.name} (${s.badge})`, slots: { ...s.slots } };
          const client = getSupabase();
          if (client && authState.user) {
            saveSuggestionBtn.disabled = true;
            const origLabel = saveSuggestionBtn.textContent;
            saveSuggestionBtn.textContent = "Saving…";
            (async () => {
              try {
                const { error } = await client.from("outfits").insert({
                  id: newOutfit.id,
                  user_id: authState.user.id,
                  name: newOutfit.name.slice(0, 80),
                  slots: newOutfit.slots,
                });
                if (error) throw error;
                recordRateLimit("save");
                state.outfits.unshift(newOutfit);
                renderSavedOutfits();
                renderHome();
                showToast("Outfit saved to your account.");
              } catch (err) {
                showToast(formatCloudError(err, "Could not save outfit."));
              } finally {
                saveSuggestionBtn.disabled = false;
                saveSuggestionBtn.textContent = origLabel;
              }
            })();
            return;
          }
          state.outfits.unshift(newOutfit);
          saveState();
          renderSavedOutfits();
          renderHome();
          showToast("Outfit saved to your board.");
        }
        return;
      }

      const occasionChipBtn = e.target.closest("[data-suggestion-occasion]");
      if (occasionChipBtn) {
        ui.suggestionOccasion = occasionChipBtn.dataset.suggestionOccasion;
        ui.suggestionVisibleCount = ui.suggestionPageSize;
        ui.suggestionShownKeys = new Set();
        renderSuggestions();
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (!document.getElementById("import-browser-modal").hidden) closeBrowserImportModal();
        else if (!document.getElementById("auth-modal").hidden) closeAuthModal();
        else if (!document.getElementById("camera-modal").hidden) closeCameraModal();
        else if (!document.getElementById("add-modal").hidden) closeAddModal();
        closeMobileNav();
      }
      if ((e.key === "Enter" || e.key === " ") && e.target.matches("[data-slot-select].slot-card")) {
        e.preventDefault();
        ui.activeBoardSlot = e.target.dataset.slotSelect;
        renderOutfitBoard();
      }
    });

    // Mobile nav toggle
    const navToggle = document.querySelector(".nav-toggle");
    navToggle.addEventListener("click", () => {
      const nav = document.getElementById("primary-nav");
      const open = nav.classList.toggle("is-open");
      navToggle.setAttribute("aria-expanded", String(open));
    });

    // Wardrobe search, season & backup
    document.getElementById("wardrobe-search").addEventListener("input", (e) => {
      ui.wardrobeSearch = e.target.value;
      renderWardrobe();
    });
    document.getElementById("season-filter").addEventListener("change", (e) => {
      ui.wardrobeSeason = e.target.value;
      renderWardrobe();
    });
    document.getElementById("btn-export-backup").addEventListener("click", exportBackup);
    const importInput = document.getElementById("import-backup-input");
    document.getElementById("btn-import-backup").addEventListener("click", () => {
      if (!requireAuthForSave("restore a backup")) return;
      importInput.value = "";
      importInput.click();
    });
    importInput.addEventListener("change", (e) => importBackupFile(e.target.files?.[0]));

    // Outfit board controls
    document.getElementById("btn-randomize-board").addEventListener("click", () => {
      let picked = 0;
      CATEGORIES.forEach((cat) => {
        const pool = state.items.filter((i) => i.category === cat);
        if (pool.length && (cat === "Tops" || cat === "Bottoms" || cat === "Shoes" || Math.random() > 0.35)) {
          ui.boardSelection[cat] = pool[Math.floor(Math.random() * pool.length)].id;
          picked++;
        } else {
          ui.boardSelection[cat] = null;
        }
      });
      renderOutfitBoard();
      if (!picked) showToast("Add clothing items first.");
    });
    document.getElementById("btn-clear-board").addEventListener("click", () => {
      CATEGORIES.forEach((cat) => {
        ui.boardSelection[cat] = null;
      });
      document.getElementById("outfit-name-input").value = "";
      renderOutfitBoard();
    });
    const saveOutfitSubmitBtn = document.querySelector('#save-outfit-form button[type="submit"]');
    if (saveOutfitSubmitBtn) {
      saveOutfitSubmitBtn.addEventListener("click", (e) => {
        if (!isSignedIn()) {
          e.preventDefault();
          requireAuthForSave("save outfits");
        }
      });
    }
    document.getElementById("save-outfit-form").addEventListener("submit", (e) => {
      e.preventDefault();
      if (!requireAuthForSave("save outfits")) return;
      const input = document.getElementById("outfit-name-input");
      const name = input.value.trim();
      const count = CATEGORIES.filter((cat) => ui.boardSelection[cat] && getItemById(ui.boardSelection[cat])).length;
      if (count < 2) {
        showToast("Pick at least two pieces to save an outfit.");
        return;
      }
      if (!name) {
        input.focus();
        return;
      }
      if (!checkOutfitLimit().ok) return;
      if (!enforceRateLimitOrToast("save", RATE_LIMIT_SAVES_PER_MIN, "saves").ok) return;
      const newOutfit = { id: uid("outfit"), name, slots: { ...ui.boardSelection } };
      const client = getSupabase();
      if (client && authState.user) {
        if (saveOutfitSubmitBtn) {
          saveOutfitSubmitBtn.disabled = true;
          saveOutfitSubmitBtn.textContent = "Saving…";
        }
        (async () => {
          try {
            const { error } = await client.from("outfits").insert({
              id: newOutfit.id,
              user_id: authState.user.id,
              name: newOutfit.name.slice(0, 80),
              slots: newOutfit.slots,
            });
            if (error) throw error;
            recordRateLimit("save");
            state.outfits.unshift(newOutfit);
            input.value = "";
            renderSavedOutfits();
            renderHome();
            showToast(`Saved "${name}" to your account.`);
          } catch (err) {
            // Keep typed outfit name and selected pieces intact!
            showToast(formatCloudError(err, "Could not save outfit. Your selections are still here."));
          } finally {
            if (saveOutfitSubmitBtn) {
              saveOutfitSubmitBtn.disabled = false;
              saveOutfitSubmitBtn.textContent = "Save Outfit";
            }
          }
        })();
        return;
      }
      state.outfits.unshift(newOutfit);
      saveState();
      input.value = "";
      renderSavedOutfits();
      renderHome();
      showToast(`Saved "${name}".`);
    });

    // Suggestions controls
    document.getElementById("suggestion-occasion").addEventListener("change", (e) => {
      ui.suggestionOccasion = e.target.value;
      ui.suggestionVisibleCount = ui.suggestionPageSize;
      ui.suggestionShownKeys = new Set();
      renderSuggestions();
    });
    document.getElementById("suggestion-season").addEventListener("change", (e) => {
      ui.suggestionSeason = e.target.value;
      ui.suggestionVisibleCount = ui.suggestionPageSize;
      ui.suggestionShownKeys = new Set();
      renderSuggestions();
    });
    document.getElementById("btn-refresh-suggestions").addEventListener("click", () => {
      ui.suggestionSeed++;
      ui.suggestionVisibleCount = ui.suggestionPageSize;
      renderSuggestions({ shuffle: true });
    });
    document.getElementById("btn-show-more-suggestions").addEventListener("click", () => {
      ui.suggestionVisibleCount += ui.suggestionPageSize;
      renderSuggestions({ append: true });
    });
    document.getElementById("btn-show-less-suggestions").addEventListener("click", () => {
      ui.suggestionVisibleCount = ui.suggestionPageSize;
      renderSuggestions({ collapse: true });
      const section = document.getElementById("view-suggestions");
      if (section) {
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const destTop = section.getBoundingClientRect().top + window.scrollY - 70;
        window.scrollTo({
          top: Math.max(0, Math.round(destTop)),
          behavior: reduced ? "auto" : "smooth",
        });
      }
    });

    // Phase 2: Auth modal & navbar controls
    document.getElementById("btn-nav-signin").addEventListener("click", () => openAuthModal());
    document.getElementById("btn-nav-signout").addEventListener("click", signOutUser);
    document.getElementById("close-auth-modal").addEventListener("click", closeAuthModal);
    document.getElementById("auth-modal").addEventListener("click", (e) => {
      if (e.target.id === "auth-modal") closeAuthModal();
    });
    document.getElementById("btn-google-signin").addEventListener("click", signInWithGoogle);

    // Phase 3: Cloud retry & browser import controls
    document.getElementById("btn-cloud-retry").addEventListener("click", () => {
      if (isSignedIn()) loadAccountData();
    });
    document.getElementById("btn-open-browser-import").addEventListener("click", openBrowserImportModal);
    document.getElementById("btn-dismiss-browser-import").addEventListener("click", () => {
      if (authState.user) {
        try {
          localStorage.setItem(importDismissKey(authState.user.id), "1");
        } catch (_err) {
          // ignore
        }
      }
      updateBrowserImportBanner();
    });
    document.getElementById("close-import-browser-modal").addEventListener("click", closeBrowserImportModal);
    document.getElementById("btn-cancel-browser-import").addEventListener("click", closeBrowserImportModal);
    document.getElementById("import-browser-modal").addEventListener("click", (e) => {
      if (e.target.id === "import-browser-modal") closeBrowserImportModal();
    });
    document.getElementById("btn-confirm-browser-import").addEventListener("click", runBrowserImportToCloud);
    window.addEventListener("offline", () => {
      if (isSignedIn()) {
        showToast("You're offline. Changes won't be saved until your connection returns.");
      }
    });
    window.addEventListener("online", () => {
      if (isSignedIn() && authState.cloudError) loadAccountData();
    });

    // Add / Edit modal controls
    document.getElementById("close-add-modal").addEventListener("click", closeAddModal);
    document.getElementById("cancel-add-modal").addEventListener("click", closeAddModal);
    document.getElementById("add-modal").addEventListener("click", (e) => {
      if (e.target.id === "add-modal") closeAddModal();
    });
    document.getElementById("item-category").addEventListener("change", (e) => syncStyleSelect(e.target.value));
    document.getElementById("item-color-hex").addEventListener("input", (e) => {
      document.getElementById("item-color-hex-label").textContent = e.target.value.toUpperCase();
    });
    document.getElementById("item-photo").addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) {
        clearModalPhoto();
        return;
      }
      if (!isAllowedImageFile(file)) {
        showToast("Only JPG, PNG, and WebP photos are allowed.");
        clearModalPhoto();
        return;
      }
      if (!enforceRateLimitOrToast("upload", RATE_LIMIT_UPLOADS_PER_MIN, "uploads").ok) {
        clearModalPhoto();
        return;
      }
      const rawType = String(file.type || "").toLowerCase();
      const preferredMime = rawType === "image/png" || rawType === "image/webp" ? rawType : "image/jpeg";
      const reader = new FileReader();
      reader.onload = () =>
        compressDataUrl(
          reader.result,
          (compressed) => {
            if (estimateDataUrlBytes(compressed) > 512 * 1024) {
              showToast("Photo is still too large after compression. Please pick a smaller image.");
              clearModalPhoto();
              return;
            }
            setModalPhotoPreview(compressed);
          },
          () => showToast("Could not read that image."),
          preferredMime
        );
      reader.readAsDataURL(file);
    });
    document.getElementById("clear-photo-btn").addEventListener("click", clearModalPhoto);

    // Live camera button inside Add/Edit modal
    document.getElementById("btn-open-camera").addEventListener("click", openCameraModal);
    document.getElementById("close-camera-modal").addEventListener("click", closeCameraModal);
    document.getElementById("btn-cancel-camera").addEventListener("click", closeCameraModal);
    document.getElementById("btn-capture-photo").addEventListener("click", () => {
      const video = document.getElementById("camera-video");
      const canvas = document.getElementById("camera-canvas");
      if (!video.videoWidth || !video.videoHeight) return;
      let w = video.videoWidth;
      let h = video.videoHeight;
      if (w > MAX_PHOTO_SIDE || h > MAX_PHOTO_SIDE) {
        const s = MAX_PHOTO_SIDE / Math.max(w, h);
        w = Math.round(w * s);
        h = Math.round(h * s);
      }
      canvas.width = w;
      canvas.height = h;
      canvas.getContext("2d").drawImage(video, 0, 0, w, h);
      ui.capturedImageData = compressCanvasToLimit(canvas, "image/jpeg");
      const preview = document.getElementById("camera-preview-img");
      preview.src = ui.capturedImageData;
      preview.hidden = false;
      video.hidden = true;
      document.getElementById("camera-live-controls").hidden = true;
      document.getElementById("camera-review-controls").hidden = false;
    });
    document.getElementById("btn-retake-photo").addEventListener("click", () => {
      ui.capturedImageData = "";
      document.getElementById("camera-preview-img").hidden = true;
      document.getElementById("camera-video").hidden = false;
      document.getElementById("camera-review-controls").hidden = true;
      document.getElementById("camera-live-controls").hidden = false;
    });
    document.getElementById("btn-confirm-photo").addEventListener("click", () => {
      const img = ui.capturedImageData;
      closeCameraModal();
      if (img) setModalPhotoPreview(img);
    });

    document.getElementById("add-clothing-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!requireAuthForSave("save clothing")) return;
      if (authState.saveBusy) return;
      const name = document.getElementById("item-name").value.trim();
      const colorName = document.getElementById("item-color-name").value.trim();
      if (!name || !colorName) return;

      const payload = {
        name,
        category: document.getElementById("item-category").value,
        style: document.getElementById("item-style").value,
        colorName,
        colorHex: document.getElementById("item-color-hex").value,
        season: document.getElementById("item-season").value,
        occasion: document.getElementById("item-occasion").value,
        notes: document.getElementById("item-notes").value.trim(),
        image: ui.uploadedImageData,
      };

      const client = getSupabase();
      const submitBtn = document.getElementById("save-item-submit");
      const editingId = ui.editingItemId;

      if (!editingId) {
        const lim = checkClothingItemLimit();
        if (!lim.ok) {
          setAddFormError(lim.message);
          return;
        }
      }
      const saveRl = enforceRateLimitOrToast("save", RATE_LIMIT_SAVES_PER_MIN, "saves");
      if (!saveRl.ok) {
        setAddFormError(saveRl.message);
        return;
      }

      const hasNewPhoto = Boolean(payload.image && String(payload.image).startsWith("data:image/"));
      if (hasNewPhoto) {
        const upRl = enforceRateLimitOrToast("upload", RATE_LIMIT_UPLOADS_PER_MIN, "uploads");
        if (!upRl.ok) {
          setAddFormError(upRl.message);
          return;
        }
      }

      if (client && authState.user) {
        authState.saveBusy = true;
        setAddFormError("");
        const origText = submitBtn ? submitBtn.textContent : "Save";
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = "Saving…";
        }
        try {
          const itemId = editingId || uid("item");
          const prev = editingId ? state.items.find((i) => i.id === editingId) : null;
          let imagePath = prev ? prev.imagePath || "" : "";
          let displayImage = prev ? prev.image || "" : "";
          let oldPathToDelete = "";

          if (hasNewPhoto) {
            const uploaded = await cloudUploadPhoto(itemId, payload.image);
            recordRateLimit("upload");
            if (imagePath && imagePath !== uploaded.path) oldPathToDelete = imagePath;
            imagePath = uploaded.path;
            displayImage = uploaded.signedUrl || payload.image;
          } else if (!payload.image && imagePath) {
            oldPathToDelete = imagePath;
            imagePath = "";
            displayImage = "";
          }

          const dbRow = itemToDbRow({ id: itemId, ...payload }, authState.user.id, imagePath);
          if (editingId) {
            const { error } = await client
              .from("clothing_items")
              .update(dbRow)
              .eq("user_id", authState.user.id)
              .eq("id", editingId);
            if (error) throw error;
          } else {
            const { error } = await client.from("clothing_items").insert(dbRow);
            if (error) throw error;
          }
          recordRateLimit("save");

          if (oldPathToDelete) await cloudRemovePhoto(oldPathToDelete);

          const savedItem = { id: itemId, ...payload, imagePath, image: displayImage };
          if (editingId) {
            const idx = state.items.findIndex((i) => i.id === editingId);
            if (idx !== -1) state.items[idx] = savedItem;
          } else {
            state.items.unshift(savedItem);
          }

          closeAddModal();
          renderHome();
          renderWardrobe();
          renderOutfitBoard();
          renderSuggestions();
          showToast(editingId ? `Updated "${payload.name}".` : `Added "${payload.name}" to your account.`);
        } catch (err) {
          // Keep modal open and preserve everything the user typed!
          const msg = formatCloudError(err, "Could not save item. Nothing you typed was lost.");
          setAddFormError(msg);
          showToast(msg);
        } finally {
          authState.saveBusy = false;
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = origText;
          }
        }
        return;
      }

      if (editingId) {
        const idx = state.items.findIndex((i) => i.id === editingId);
        if (idx !== -1) {
          const prev = state.items[idx];
          state.items[idx] = { ...prev, ...payload };
          if (saveState()) {
            closeAddModal();
            renderHome();
            renderWardrobe();
            if (ui.route === "outfit-board") renderOutfitBoard();
            if (ui.route === "suggestions") renderSuggestions();
            showToast(`Updated "${payload.name}".`);
          } else {
            state.items[idx] = prev;
          }
        }
        return;
      }

      const newItem = { id: uid("item"), ...payload };
      state.items.unshift(newItem);
      if (saveState()) {
        closeAddModal();
        renderHome();
        renderWardrobe();
        if (ui.route === "outfit-board") renderOutfitBoard();
        if (ui.route === "suggestions") renderSuggestions();
        showToast(`Added "${newItem.name}" to your wardrobe.`);
      } else {
        state.items.shift();
      }
    });

    window.addEventListener("hashchange", () => {
      const hashRoute = window.location.hash.replace("#", "") || "home";
      setRoute(hashRoute, false);
    });
  }

  /* ------------------------------------------------------------------------
     Init
     ------------------------------------------------------------------------ */
  async function init() {
    if ("scrollRestoration" in history) {
      history.scrollRestoration = "manual";
    }
    if (window.location.hash) {
      history.replaceState(null, "", window.location.pathname + window.location.search);
    }
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });

    await hydrateStateFromIndexedDb();
    syncStyleSelect("Tops");
    bindEvents();
    renderAllSections();
    initHomeCloset();
    initSmartNavigation();
    initGlobalTilt();
    initCursorGlowAndParallax();
    initScrollExperience();

    await initAuth();
    setActiveNavHighlight("home");
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    updateHomeScrollScene();
  }

  init();
})();
