/* ════════════════════════════════════════════════════════════
   jStyles storefront — script.js
   • Menu, store tiles, product catalog (no prices on the web)
   • Pick colour/size on the card → cart → "Send request" to Apps Script
   • My Work gallery + lightbox
   • Custom request form (contact page)
   Orders go to the Google Apps Script web app as JSON
   (Content-Type text/plain, so the browser skips the CORS preflight).
   ════════════════════════════════════════════════════════════ */
'use strict';

/* ────────────────────────────────────────────────────────────
   1. SETTINGS — the only block you normally need to edit
   ──────────────────────────────────────────────────────────── */
const CONFIG = {
  // Deploy Code.gs as a Web app (Execute as: Me · Access: Anyone),
  // then paste the URL that ends in /exec here.
  APPS_SCRIPT_URL: 'https://script.google.com/macros/s/AKfycbzlguwlYsCG_GmUfQSM79kjxQ3qdzdlsiVWQ5lrice8OKmo09xlXUUStkF0scDpfFS_/exec',

  // Ask the Apps Script which items are sold out / closed on page load
  // (Products sheet → Stock and Active columns). Prices are never sent to the site.
  SYNC_CATALOG: true,

  IMAGE_BASE: 'images/',
  WORK_IMAGE_BASE: 'images/work/',
  CONTACT_EMAIL: 'jstyles.pro@gmail.com',
  CONTACT_SMS: '+16132986301',
  CONTACT_PHONE_LABEL: '613-298-6301',
  PRICING_NOTE: 'Pricing will be confirmed by email.',
  MAX_QTY_PER_LINE: 25,
  REQUEST_TIMEOUT_MS: 45000,
  UPLOAD_TIMEOUT_MS: 120000,       // custom requests with files take longer
  MAX_UPLOAD_FILES: 3,
  MAX_UPLOAD_MB: 5,
  STORAGE_KEY: 'jstyles_cart_v1'
};

/* ────────────────────────────────────────────────────────────
   2. STORES
   theme → colours for the tile and the store page (see styles.css)
   listed: false → hide store links; preserve direct store URLs and ordering
   ──────────────────────────────────────────────────────────── */
const COLLECTIONS = [
  { id: 'fan-gear', listed: false, page: 'wos.html', theme: 'wos', num: '01', name: 'WOS Fan Gear', eyebrow: 'West Ottawa Soccer',
    blurb: 'Official club fan gear: hoodies, tees, tanks, sweats and caps.', image: 'logos/wos_logo.webp' },
  { id: 'tournament', listed: false, page: 'tournament.html', theme: 'tournament', num: '02', name: 'Tournament Merch', eyebrow: 'Event drops',
    blurb: 'Limited-run merch from the tournaments we kit out.', image: 'logos/wc27_logo.webp' },
  { id: 'aiden-army', page: 'aiden-army.html', theme: 'aiden', num: '01', name: "Aiden's Army", eyebrow: 'Fundraiser',
    blurb: 'Fundraiser apparel. Wear it and show your support.', image: 'logos/aiden.webp' }
];

const TYPES = [
  { id: 'all', label: 'All gear' },
  { id: 'hoodie', label: 'Hoodies' },
  { id: 'tee', label: 'Tees & tops' },
  { id: 'hat', label: 'Hats & Toques' },
  { id: 'bottoms', label: 'Bottoms' }
];

/* ────────────────────────────────────────────────────────────
   3. CATALOG  (no prices here — pricing is confirmed by email)
   collection → must match an id in COLLECTIONS
   type       → hoodie | tee | hat | bottoms (drives the filter chips)
   colors     → optional; each colour can swap the product image
   sizes      → array of { title, sizes[] } groups
   option     → optional extra choice, e.g. logo size
   status     → 'closed' hides the add button and shows "Drop closed"
   ──────────────────────────────────────────────────────────── */
const SIZES = {
  youth: ['Youth S', 'Youth M', 'Youth L', 'Youth XL'],
  adult: ['Adult XS', 'Adult S', 'Adult M', 'Adult L', 'Adult XL', 'Adult XXL', 'Adult XXXL'],
  youthAiden: ['Youth XS', 'Youth S', 'Youth M', 'Youth L', 'Youth XL'],
  adultAiden: ['Adult XS', 'Adult S', 'Adult M', 'Adult L', 'Adult XL']
};
const YOUTH_ADULT = [{ title: 'Youth', sizes: SIZES.youth }, { title: 'Adult', sizes: SIZES.adult }];
const AIDEN_SIZES = [{ title: 'Youth', sizes: SIZES.youthAiden }, { title: 'Adult', sizes: SIZES.adultAiden }];
const ONE_SIZE = [{ title: 'One size', sizes: ['One Size'] }];
const BLACK = '#111111';
const WHITE = '#f2f2f2';
const LOGO_OPTION = { label: 'Logo size', values: ['Large Logo', 'Small Logo'] };

const PRODUCTS = [
  // ── WOS Fan Gear ─────────────────────────────
  { id: 'wos-hoodie', name: 'Elite Sideline Hoodie', collection: 'fan-gear', type: 'hoodie', featured: true,
    image: 'products/wos/black_hoodie.webp', sizes: YOUTH_ADULT, sizeChart: 'size-charts/sizing_chart.webp',
    desc: 'Heavyweight pullover hoodie with the West Ottawa crest. Built for cold sidelines and colder streets.' },
  { id: 'wos-quarter-zip', name: 'Sideline Quarter Zip', collection: 'fan-gear', type: 'hoodie', badge: 'New',
    image: 'products/wos/black_quarter_zip.webp', sizes: YOUTH_ADULT, sizeChart: 'size-charts/sizing_chart.webp',
    desc: 'Fleece 1/4-zip pullover with a tonal West Ottawa crest, stand-up collar and ribbed cuffs. Easy layer for the sideline.' },
  { id: 'wos-tee', name: 'Sideline Tee', collection: 'fan-gear', type: 'tee',
    image: 'products/wos/sideline_TEE.webp', sizes: YOUTH_ADULT, sizeChart: 'size-charts/sizing_chart_tee.webp',
    desc: 'Everyday cotton tee with a tonal club crest. Clean enough for anywhere.' },
  { id: 'wos-long-sleeve', name: 'Long Sleeve', collection: 'fan-gear', type: 'tee',
    image: 'products/wos/black_long.webp', sizes: YOUTH_ADULT, sizeChart: 'size-charts/sizing_chart_tee.webp',
    desc: 'Long sleeve layer for early-season games and late-night training.' },
  { id: 'wos-womens-tank', name: "Women's Tank Top", collection: 'fan-gear', type: 'tee',
    image: 'products/wos/black_Tank.webp', sizes: YOUTH_ADULT,
    desc: 'Lightweight tank for summer tournaments and warm-ups.' },
  { id: 'wos-mens-tank', name: "Men's Tank Top", collection: 'fan-gear', type: 'tee',
    image: 'products/wos/black_Tank.webp', sizes: YOUTH_ADULT,
    desc: 'Breathable tank with the club crest — gym, pitch or patio.' },
  { id: 'wos-sweats', name: 'Sideline Sweats', collection: 'fan-gear', type: 'bottoms',
    image: 'products/wos/black_sweats.webp', sizes: YOUTH_ADULT,
    desc: 'Comfortable fleece joggers to match the hoodie.' },
  { id: 'wos-cap', name: 'Ball Cap', collection: 'fan-gear', type: 'hat',
    image: 'products/wos/black_hat.webp', sizes: ONE_SIZE,
    desc: 'Structured cap with a tonal crest. Adjustable, one size fits most.' },
  { id: 'wos-snapback', name: 'Snapback Trucker Cap', collection: 'fan-gear', type: 'hat', badge: 'New',
    image: 'products/wos/black_snapback.webp', sizes: ONE_SIZE,
    desc: 'Black trucker cap with a mesh back and a red leather West Ottawa Soccer patch. Snapback closure, one size fits most.' },
  { id: 'wos-toque', name: 'Cuffed Toque', collection: 'fan-gear', type: 'hat', badge: 'New',
    image: 'products/wos/black_toque.webp', sizes: ONE_SIZE,
    desc: 'Black knit toque with a fold-over cuff and a red leather West Ottawa Soccer patch. One size fits most.' },
  { id: 'wos-pom-toque', name: 'Striped Pom Toque', collection: 'fan-gear', type: 'hat', badge: 'New',
    colors: [
      { name: 'Black & White', hex: 'linear-gradient(135deg, #111111 50%, #f2f2f2 50%)', image: 'products/wos/pom_toque_black_white.webp' },
      { name: 'Red & Black', hex: 'linear-gradient(135deg, #c8102e 50%, #111111 50%)', image: 'products/wos/pom_toque_red_black.webp' },
      { name: 'Grey & White', hex: 'linear-gradient(135deg, #656569 50%, #f2f2f2 50%)', image: 'products/wos/pom_toque_grey_white.webp' }
    ],
    sizes: ONE_SIZE,
    desc: 'Striped knit toque with a cuff, a pom on top and the red West Ottawa Soccer patch. Choose Black & White, Red & Black or Grey & White. One size fits most.' },
  { id: 'wos-muskoka', name: 'Ribbed Muskoka Toque', collection: 'fan-gear', type: 'hat', badge: 'New',
    image: 'products/wos/ribbed_muskoka_toque.webp', sizes: ONE_SIZE,
    desc: 'Chunky ribbed black toque with a fold-over cuff and the red West Ottawa Soccer patch. One size fits most.' },
  { id: 'wos-beanie', name: 'Knit Beanie', collection: 'fan-gear', type: 'hat', badge: 'New',
    image: 'products/wos/knit_beanie.webp', sizes: ONE_SIZE,
    desc: 'Simple black knit beanie with no cuff and the red West Ottawa Soccer patch. One size fits most.' },

  // ── Aiden's Army ─────────────────────────────
  { id: 'aa-hoodie', name: "Aiden's Army Hoodie", collection: 'aiden-army', type: 'hoodie', featured: true,
    image: 'products/aiden-army/aiden_hoodie.webp', sizes: AIDEN_SIZES,
    desc: 'A warm, comfortable green hoodie made to show your support for Aiden’s Army.' },
  { id: 'aa-tee', name: "Aiden's Army Tee", collection: 'aiden-army', type: 'tee',
    image: 'products/aiden-army/aiden_tee.webp', sizes: AIDEN_SIZES,
    desc: 'A lightweight kelly green tee for friends, family, teammates and supporters.' },
  { id: 'aa-cap', name: "Aiden's Army Ball Cap", collection: 'aiden-army', type: 'hat',
    image: 'products/aiden-army/aiden_cap.webp', sizes: ONE_SIZE,
    desc: 'Evergreen ball cap with a one-size fit and a whole lot of support behind it.' },
  { id: 'aa-fitted', name: "Aiden's Army Fitted Hat", collection: 'aiden-army', type: 'hat',
    image: 'products/aiden-army/aiden_black_fitted_hat.webp', sizes: [{ title: 'Fitted', sizes: ['S/M', 'L/XL'] }],
    desc: 'Clean black fitted hat made to show your support for Aiden’s Army.' },

  // ── Tournament Drops ─────────────────────────
  { id: 'grind-hoodie', name: 'The Grind Hoodie', collection: 'tournament', type: 'hoodie', featured: true, badge: 'New',
    colors: [{ name: 'Black', hex: BLACK, image: 'products/tournament/grind_black.webp' }, { name: 'White', hex: WHITE, image: 'products/tournament/grind_white.webp' }],
    sizes: YOUTH_ADULT, sizeChart: 'size-charts/sizing_chart.webp',
    desc: 'Official tournament hoodie with the full-colour Grind skyline crest.' },
  { id: '613-hoodie', name: '613 Showdown Hoodie', collection: 'tournament', type: 'hoodie', featured: true, badge: 'New',
    colors: [{ name: 'Black', hex: BLACK, image: 'products/tournament/613_black.webp' }, { name: 'White', hex: WHITE, image: 'products/tournament/613_white.webp' }],
    sizes: YOUTH_ADULT, sizeChart: 'size-charts/sizing_chart.webp',
    desc: 'Rep the 613. Official 613 Showdown hoodie with the Ottawa skyline shield.' },
  { id: 'wc27-hoodie', name: 'Warrior Classic 2027 Hoodie', collection: 'tournament', type: 'hoodie', featured: true, badge: 'New',
    colors: [{ name: 'Black', hex: BLACK, image: 'products/tournament/wc27_black.webp' }, { name: 'White', hex: WHITE, image: 'products/tournament/wc27_white.webp' }],
    sizes: YOUTH_ADULT, sizeChart: 'size-charts/sizing_chart.webp',
    desc: 'Official WOSC Warrior Classic 2027 hoodie with the full-colour maple leaf and Parliament crest.' },
  { id: 'wc-hoodie', name: 'Warrior Classic Hoodie', collection: 'tournament', type: 'hoodie', status: 'closed',
    colors: [{ name: 'Black', hex: BLACK, image: 'products/tournament/warrior_black_large.webp' }, { name: 'White', hex: WHITE, image: 'products/tournament/warrior_white_large.webp' }],
    option: LOGO_OPTION, sizes: YOUTH_ADULT, sizeChart: 'size-charts/sizing_chart.webp',
    desc: 'Gold-crest Warrior Classic hoodie. Pick a large or small logo print.' },
  { id: 'wc-tee', name: 'Warrior Classic Tee', collection: 'tournament', type: 'tee', status: 'closed',
    colors: [{ name: 'Black', hex: BLACK, image: 'products/tournament/wc_tee_black_large.webp' }, { name: 'White', hex: WHITE, image: 'products/tournament/wc_tee_white_large.webp' }],
    option: LOGO_OPTION, sizes: YOUTH_ADULT, sizeChart: 'size-charts/sizing_chart_tee.webp',
    desc: 'Warrior Classic tournament tee with the gold crest.' }
];

/* ────────────────────────────────────────────────────────────
   4. MY WORK — past pieces (add new ones here)
   images live in images/work/ ; type → hoodie | tee (filter chips)
   ──────────────────────────────────────────────────────────── */
const WORK_TYPES = [
  { id: 'all', label: 'All work' },
  { id: 'hoodie', label: 'Hoodies & zips' },
  { id: 'tee', label: 'Tees' }
];

const WORK = [
  { id: 'ash-hoodie', title: 'All Saints Harmonics Hoodie', type: 'hoodie', tag: 'Hoodie',
    desc: 'Red pullover hoodie with a large full-colour logo across the chest.',
    images: [{ src: 'ash_harmonics_hoodie.webp', label: 'Front' }] },
  { id: 'aqua-tots-zip', title: 'Aqua Tots Quarter Zip', type: 'hoodie', tag: 'Quarter zip',
    desc: 'Navy quarter-zip with a left-chest logo on the front and a multi-colour print across the back.',
    images: [{ src: 'navy_quarter_zip_front.webp', label: 'Front' }, { src: 'navy_quarter_zip_back.webp', label: 'Back' }] },
  { id: 'supervisor-tee', title: 'Supervisor Staff Tee', type: 'tee', tag: 'Staff tee',
    desc: 'Orange performance tee with a bold title and sponsor logos printed on the back.',
    images: [{ src: 'supervisor_staff_tee.webp', label: 'Back' }] },
  { id: 'orange-tee', title: 'Orange Performance Tee', type: 'tee', tag: 'Custom tee',
    desc: 'Orange performance tee with a full-colour chest graphic and a row of round icons.',
    images: [{ src: 'orange_performance_tee.webp', label: 'Front' }] }
];

/* ────────────────────────────────────────────────────────────
   5. STATE + helpers
   ──────────────────────────────────────────────────────────── */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

// Which page are we on? Set by <body data-page="…" data-collection="…">
const PAGE = document.body.dataset.page || 'home';
const PAGE_COLLECTION = document.body.dataset.collection || '';
const CART_KEY = CONFIG.STORAGE_KEY + '_' + (PAGE_COLLECTION || 'home');   // one list per store

const state = {
  filter: { type: 'all' },
  workFilter: 'all',
  work: null,             // lightbox: { list, index, view }
  cart: [],
  pd: null,               // product sheet selection
  pendingOrder: null,     // keeps the same order id when retrying
  submitting: false,
  lastFocus: null
};

const img = file => CONFIG.IMAGE_BASE + file;
const workImg = file => CONFIG.WORK_IMAGE_BASE + file;
const productById = id => PRODUCTS.find(p => p.id === id);
const collectionById = id => COLLECTIONS.find(c => c.id === id);
const isAvailable = p => p.status !== 'closed' && p.active !== false && !(typeof p.stock === 'number' && p.stock <= 0);
const lineKey = l => [l.productId, l.color, l.size, l.option].join('|');
const isWebAppUrl = url => /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(String(url).trim());
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function escapeHTML(v) {
  return String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function makeId(prefix) {
  const stamp = new Date().toISOString().replace(/\D/g, '').slice(2, 12);
  const rand = (window.crypto?.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2)).replace(/-/g, '').slice(0, 5).toUpperCase();
  return `${prefix}-${stamp}-${rand}`;
}

function loadCart() {
  try {
    const raw = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
    return Array.isArray(raw)
      ? raw.filter(l => productById(l.productId)?.collection === PAGE_COLLECTION && l.qty > 0)
          .map(l => ({ productId: l.productId, color: l.color || '', size: l.size, option: l.option || '', qty: Math.floor(l.qty) }))
      : [];
  } catch { return []; }
}
function saveCart() {
  try { localStorage.setItem(CART_KEY, JSON.stringify(state.cart)); } catch { /* private mode */ }
}
const cartCount = () => state.cart.reduce((n, l) => n + l.qty, 0);

function toast(message, isError = false) {
  const stack = $('#toastStack');
  if (!stack) return;
  const el = document.createElement('div');
  el.className = 'toast' + (isError ? ' error' : '');
  el.textContent = message;
  stack.appendChild(el);
  setTimeout(() => { el.classList.add('leaving'); setTimeout(() => el.remove(), 260); }, isError ? 5000 : 2600);
}

/* ────────────────────────────────────────────────────────────
   6. STORE TILES (home + bottom of each store page)
   ──────────────────────────────────────────────────────────── */
function storeTile(c) {
  const count = PRODUCTS.filter(p => p.collection === c.id && isAvailable(p)).length;
  return `
    <a class="store-tile theme-${c.theme}" href="${c.page}">
      <span class="tile-num stencil" aria-hidden="true">${c.num}</span>
      <img class="tile-logo" src="${img(c.image)}" alt="" loading="lazy" width="160" height="160" />
      <span class="tile-copy">
        <span class="tile-eyebrow">${escapeHTML(c.eyebrow)}</span>
        <span class="tile-name">${escapeHTML(c.name)}</span>
        <span class="tile-meta">${plural(count, 'item')} open</span>
        <span class="tile-go">Shop now <span aria-hidden="true">→</span></span>
      </span>
    </a>`;
}

const CUSTOM_TILE = `
    <a class="store-tile theme-jstyles custom-tile" href="contact.html#custom">
      <span class="tile-num stencil" aria-hidden="true">02</span>
      <span class="tile-mark" aria-hidden="true">JS</span>
      <span class="tile-copy">
        <span class="tile-eyebrow">Made for you</span>
        <span class="tile-name">Custom Merch</span>
        <span class="tile-meta">Your team, your design</span>
        <span class="tile-go">Start custom <span aria-hidden="true">→</span></span>
      </span>
    </a>`;

function renderStoreTiles(target, exceptId) {
  if (!target) return;
  target.innerHTML = COLLECTIONS.filter(c => c.listed !== false && c.id !== exceptId).map(storeTile).join('') + CUSTOM_TILE;
}

/* ────────────────────────────────────────────────────────────
   7. STORE PAGE: chips + products
   ──────────────────────────────────────────────────────────── */
function renderChips() {
  const types = TYPES.filter(t => t.id === 'all' || PRODUCTS.some(p => p.collection === PAGE_COLLECTION && p.type === t.id));
  $('#typeChips').innerHTML = types.length > 2 ? types.map(t =>
    `<button class="chip" type="button" data-type="${t.id}" aria-pressed="${state.filter.type === t.id}">${escapeHTML(t.label)}</button>`).join('') : '';
}

function setFilter(type) {
  state.filter.type = type;
  $$('#typeChips .chip').forEach(c => c.setAttribute('aria-pressed', c.dataset.type === type));
  renderProducts();
}

function productImage(p, colorName) {
  const color = p.colors && (p.colors.find(c => c.name === colorName) || p.colors[0]);
  return img(color ? color.image : p.image);
}

function renderProducts() {
  const { type } = state.filter;
  const list = PRODUCTS
    .filter(p => p.collection === PAGE_COLLECTION && (type === 'all' || p.type === type))
    .sort((a, b) => (isAvailable(b) - isAvailable(a)) || ((b.featured ? 1 : 0) - (a.featured ? 1 : 0)));

  $('#productGrid').innerHTML = list.map((p, i) => {
    const available = isAvailable(p);
    const lowStock = typeof p.stock === 'number' && p.stock > 0 && p.stock <= 5;
    const badge = !available
      ? `<span class="badge out">${p.status === 'closed' ? 'Drop closed' : 'Sold out'}</span>`
      : lowStock ? `<span class="badge">Only ${p.stock} left</span>`
      : p.badge ? `<span class="badge">${escapeHTML(p.badge)}</span>` : '';
    const sizes = p.sizes.flatMap(g => g.sizes);
    const needsSize = sizes.length > 1;
    const short = v => v.replace(/^(Youth|Adult) /, '');
    const sizeSelect = !needsSize ? '' : `
          <label class="card-field"><span class="sr-only">Size for ${escapeHTML(p.name)}</span>
            <select class="card-select" data-card-size ${available ? '' : 'disabled'}>
              <option value="">Pick a size</option>
              ${p.sizes.map(g => p.sizes.length > 1
                ? `<optgroup label="${escapeHTML(g.title)}">${g.sizes.map(v => `<option value="${escapeHTML(v)}">${escapeHTML(g.title)} ${escapeHTML(short(v))}</option>`).join('')}</optgroup>`
                : g.sizes.map(v => `<option value="${escapeHTML(v)}">${escapeHTML(v)}</option>`).join('')).join('')}
            </select></label>`;
    const optionSelect = !p.option ? '' : `
          <label class="card-field"><span class="sr-only">${escapeHTML(p.option.label)}</span>
            <select class="card-select" data-card-option ${available ? '' : 'disabled'}>
              ${p.option.values.map(v => `<option value="${escapeHTML(v)}">${escapeHTML(v)}</option>`).join('')}
            </select></label>`;
    const swatches = !p.colors ? '' : `
          <div class="card-swatches" role="radiogroup" aria-label="Colour for ${escapeHTML(p.name)}">
            ${p.colors.map((c, ci) => `<button class="swatch sm" type="button" role="radio" data-card-color="${escapeHTML(c.name)}" aria-checked="${ci === 0}" style="--sw:${c.hex}" aria-label="${escapeHTML(c.name)}" title="${escapeHTML(c.name)}"></button>`).join('')}
            <span class="card-color-name">${escapeHTML(p.colors[0].name)}</span>
          </div>`;
    return `
      <article class="product-card${available ? '' : ' is-out'}" data-pid="${p.id}" style="--d:${Math.min(i, 8) * 45}ms">
        <button class="media" type="button" data-open="${p.id}" aria-label="Details for ${escapeHTML(p.name)}">
          <img src="${productImage(p)}" alt="${escapeHTML(p.name)}" loading="${i < 4 ? 'eager' : 'lazy'}" decoding="async" width="400" height="460" />
          ${badge}
        </button>
        <div class="body">
          <h3>${escapeHTML(p.name)}</h3>
          <button class="details-link" type="button" data-open="${p.id}">Details${p.sizeChart ? ' &amp; size chart' : ''}</button>
          ${swatches}${optionSelect}${sizeSelect}
          <p class="card-error" role="alert" hidden>Pick a size first.</p>
          <button class="quick-add" type="button" data-quick="${p.id}" ${available ? '' : 'disabled'}>${available ? 'Add to cart' : (p.status === 'closed' ? 'Drop closed' : 'Sold out')}</button>
        </div>
      </article>`;
  }).join('');

  $('#emptyState').hidden = list.length > 0;
  $('#resultCount').textContent = plural(list.length, 'item');
}

/* ────────────────────────────────────────────────────────────
   8. PRODUCT SHEET
   ──────────────────────────────────────────────────────────── */
function openDialog(dlg) {
  state.lastFocus = document.activeElement;
  if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
  dlg.scrollTop = 0;
}
function closeDialog(dlg) {
  if (typeof dlg.close === 'function') dlg.close(); else dlg.removeAttribute('open');
}

function openProduct(id, colorName) {
  const p = productById(id);
  if (!p) return;
  const onlySize = p.sizes.length === 1 && p.sizes[0].sizes.length === 1 ? p.sizes[0].sizes[0] : null;
  state.pd = {
    product: p,
    color: p.colors ? ((colorName && p.colors.some(c => c.name === colorName)) ? colorName : p.colors[0].name) : '',
    option: p.option ? p.option.values[0] : '',
    size: onlySize || '',
    qty: 1
  };

  const col = collectionById(p.collection);
  $('#pdName').textContent = p.name;
  $('#pdDesc').textContent = p.desc || '';
  $('#pdCollection').textContent = col ? col.name : '';
  $('#pdSizeError').hidden = true;
  $('#pdSizeChartBtn').hidden = !p.sizeChart;

  $('#pdColorBlock').hidden = !p.colors;
  $('#pdColors').innerHTML = (p.colors || []).map(c =>
    `<button class="swatch" type="button" role="radio" data-color="${escapeHTML(c.name)}" style="--sw:${c.hex}" aria-label="${escapeHTML(c.name)}"></button>`).join('');

  $('#pdOptionBlock').hidden = !p.option;
  if (p.option) {
    $('#pdOptionLabel').textContent = p.option.label;
    $('#pdOptions').setAttribute('aria-label', p.option.label);
    $('#pdOptions').innerHTML = p.option.values.map(v =>
      `<button class="size-btn" type="button" role="radio" data-option="${escapeHTML(v)}">${escapeHTML(v)}</button>`).join('');
  }

  $('#pdSizes').innerHTML = p.sizes.map(g => `
    ${p.sizes.length > 1 ? `<p class="opt-group-title">${escapeHTML(g.title)}</p>` : ''}
    <div class="size-grid" role="radiogroup" aria-label="${escapeHTML(g.title)} sizes">
      ${g.sizes.map(s => `<button class="size-btn" type="button" role="radio" data-size="${escapeHTML(s)}">${escapeHTML(s.replace(/^(Youth|Adult) /, ''))}</button>`).join('')}
    </div>`).join('');

  const available = isAvailable(p);
  const add = $('#pdAddBtn');
  add.disabled = !available;
  add.textContent = available ? 'Add to cart' : (p.status === 'closed' ? 'Drop closed' : 'Sold out');
  const stockEl = $('#pdStock');
  stockEl.hidden = !(typeof p.stock === 'number' && p.stock > 0 && p.stock <= 5);
  stockEl.textContent = `Hurry — only ${p.stock} left.`;

  syncProductSheet();
  openDialog($('#productDialog'));
}

function syncProductSheet() {
  const s = state.pd;
  if (!s) return;
  const p = s.product;
  $('#pdImage').src = productImage(p, s.color);
  $('#pdImage').alt = `${p.name}${s.color ? ' — ' + s.color : ''}`;
  $('#pdColorName').textContent = s.color;
  $$('#pdColors .swatch').forEach(b => b.setAttribute('aria-checked', b.dataset.color === s.color));
  $$('#pdOptions .size-btn').forEach(b => b.setAttribute('aria-checked', b.dataset.option === s.option));
  $$('#pdSizes .size-btn').forEach(b => b.setAttribute('aria-checked', b.dataset.size === s.size));
  $('#pdQty').textContent = s.qty;
  if (isAvailable(p)) $('#pdAddBtn').textContent = s.qty > 1 ? `Add ${s.qty} to cart` : 'Add to cart';
}

function lineCap(p) {
  return Math.min(CONFIG.MAX_QTY_PER_LINE, typeof p.stock === 'number' ? p.stock : Infinity);
}

function addToCart({ productId, color = '', size, option = '', qty = 1 }) {
  const p = productById(productId);
  if (!p || !isAvailable(p)) return false;
  const line = { productId, color, size, option, qty };
  const existing = state.cart.find(l => lineKey(l) === lineKey(line));
  if (existing) existing.qty = Math.min(lineCap(p), existing.qty + qty);
  else state.cart.push({ ...line, qty: Math.min(lineCap(p), qty) });
  state.pendingOrder = null;
  saveCart();
  renderCart(true);
  return true;
}

function bindProductSheet() {
  const dlg = $('#productDialog');

  const grid = $('#productGrid');
  grid.addEventListener('change', e => {
    if (e.target.matches('[data-card-size]')) {
      const card = e.target.closest('.product-card');
      card.querySelector('.card-error').hidden = true;
      e.target.removeAttribute('aria-invalid');
    }
  });
  grid.addEventListener('click', e => {
    const card = e.target.closest('.product-card');
    const swatch = e.target.closest('[data-card-color]');
    if (swatch && card) {
      const p = productById(card.dataset.pid);
      card.querySelectorAll('[data-card-color]').forEach(b => b.setAttribute('aria-checked', b === swatch));
      card.querySelector('.card-color-name').textContent = swatch.dataset.cardColor;
      const im = card.querySelector('.media img');
      im.src = productImage(p, swatch.dataset.cardColor);
      im.alt = `${p.name} — ${swatch.dataset.cardColor}`;
      return;
    }
    const open = e.target.closest('[data-open]');
    if (open) {
      const chosen = card?.querySelector('[data-card-color][aria-checked="true"]')?.dataset.cardColor;
      openProduct(open.dataset.open, chosen);
      return;
    }
    const quick = e.target.closest('[data-quick]');
    if (!quick || !card) return;
    const p = productById(quick.dataset.quick);
    const all = p.sizes.flatMap(g => g.sizes);
    const sizeSel = card.querySelector('[data-card-size]');
    const size = all.length === 1 ? all[0] : (sizeSel?.value || '');
    if (!size) {
      card.querySelector('.card-error').hidden = false;
      sizeSel?.setAttribute('aria-invalid', 'true');
      sizeSel?.focus();
      return;
    }
    const color = card.querySelector('[data-card-color][aria-checked="true"]')?.dataset.cardColor || '';
    const option = card.querySelector('[data-card-option]')?.value || '';
    if (addToCart({ productId: p.id, color, size, option, qty: 1 })) {
      const label = [color, size === 'One Size' ? '' : size, option].filter(Boolean).join(', ');
      toast(`✓ ${p.name}${label ? ' (' + label + ')' : ''} added to your cart`);
      quick.classList.add('added');
      quick.textContent = '✓ Added';
      clearTimeout(quick._t);
      quick._t = setTimeout(() => { quick.classList.remove('added'); quick.textContent = 'Add to cart'; }, 1400);
    }
  });

  $('#pdColors').addEventListener('click', e => {
    const b = e.target.closest('[data-color]'); if (!b) return;
    state.pd.color = b.dataset.color; syncProductSheet();
  });
  $('#pdOptions').addEventListener('click', e => {
    const b = e.target.closest('[data-option]'); if (!b) return;
    state.pd.option = b.dataset.option; syncProductSheet();
  });
  $('#pdSizes').addEventListener('click', e => {
    const b = e.target.closest('[data-size]'); if (!b) return;
    state.pd.size = b.dataset.size; $('#pdSizeError').hidden = true; syncProductSheet();
  });
  $('#pdQtyMinus').addEventListener('click', () => { state.pd.qty = Math.max(1, state.pd.qty - 1); syncProductSheet(); });
  $('#pdQtyPlus').addEventListener('click', () => {
    state.pd.qty = Math.min(lineCap(state.pd.product), state.pd.qty + 1); syncProductSheet();
  });

  $('#pdAddBtn').addEventListener('click', () => {
    const s = state.pd;
    if (!s.size) {
      $('#pdSizeError').hidden = false;
      $('#pdSizes .size-btn')?.focus();
      return;
    }
    if (addToCart({ productId: s.product.id, color: s.color, size: s.size, option: s.option, qty: s.qty })) {
      closeDialog(dlg);
      toast(`✓ ${s.product.name} added to your cart`);
    }
  });

  $('#pdSizeChartBtn').addEventListener('click', () => {
    const p = state.pd?.product;
    if (!p?.sizeChart) return;
    $('#chartImage').src = img(p.sizeChart);
    openDialog($('#chartDialog'));
  });

  dlg.addEventListener('close', () => state.lastFocus?.focus?.());
}

/* ────────────────────────────────────────────────────────────
   9. CART DRAWER
   ──────────────────────────────────────────────────────────── */
function renderCart(bump = false) {
  const count = cartCount();

  const badge = $('#cartCount');
  badge.textContent = count;
  badge.classList.toggle('show', count > 0);
  if (bump && count > 0) { badge.classList.remove('bump'); void badge.offsetWidth; badge.classList.add('bump'); }
  $('#cartOpenBtn').setAttribute('aria-label', `Open cart, ${plural(count, 'item')}`);

  const bar = $('#mobileCartBar');
  bar.hidden = count === 0 || $('#cartDrawer').classList.contains('open');
  $('#mobileCartCount').textContent = count;

  $('#cartEmpty').hidden = count > 0;
  $('#bagFoot').hidden = count === 0;
  $('#cartItemCount').textContent = plural(count, 'item');
  $('#checkoutCountLabel').textContent = plural(count, 'item');

  $('#cartList').innerHTML = state.cart.map((l, i) => {
    const p = productById(l.productId);
    const variant = [l.color, l.size, l.option].filter(Boolean).join(' · ');
    return `
      <li class="cart-item">
        <img src="${productImage(p, l.color)}" alt="" loading="lazy" />
        <div>
          <h3>${escapeHTML(p.name)}</h3>
          <p class="variant">${escapeHTML(variant)}</p>
          <div class="line">
            <div class="stepper small" role="group" aria-label="Quantity for ${escapeHTML(p.name)}">
              <button type="button" data-dec="${i}" aria-label="Decrease">−</button>
              <output>${l.qty}</output>
              <button type="button" data-inc="${i}" aria-label="Increase">+</button>
            </div>
            <button class="remove" type="button" data-remove="${i}">Remove</button>
          </div>
        </div>
      </li>`;
  }).join('');
}

function setDrawerView(view) {
  $('#viewBag').hidden = view !== 'bag';
  $('#viewCheckout').hidden = view !== 'checkout';
  $('#viewSuccess').hidden = view !== 'success';
  $('#cartTitle').textContent = view === 'checkout' ? 'Send your request' : view === 'success' ? 'Request sent' : 'Your cart';
}

function openCart(view = 'bag') {
  const drawer = $('#cartDrawer');
  state.lastFocus = document.activeElement;
  setDrawerView(view);
  drawer.removeAttribute('inert');
  drawer.setAttribute('aria-hidden', 'false');
  drawer.classList.add('open');
  $('#drawerBackdrop').hidden = false;
  document.body.classList.add('no-scroll');
  $('#cartOpenBtn').setAttribute('aria-expanded', 'true');
  $('#mobileCartBar').hidden = true;
  setTimeout(() => $('#cartCloseBtn').focus(), 50);
}

function closeCart() {
  const drawer = $('#cartDrawer');
  drawer.classList.remove('open');
  drawer.setAttribute('aria-hidden', 'true');
  drawer.setAttribute('inert', '');
  $('#drawerBackdrop').hidden = true;
  document.body.classList.remove('no-scroll');
  $('#cartOpenBtn').setAttribute('aria-expanded', 'false');
  if (!$('#viewSuccess').hidden) setDrawerView('bag');
  renderCart();
  state.lastFocus?.focus?.();
}

function bindCart() {
  $('#cartOpenBtn').addEventListener('click', () => openCart());
  $('#mobileCartBar').addEventListener('click', () => openCart());
  $('#cartCloseBtn').addEventListener('click', closeCart);
  $('#drawerBackdrop').addEventListener('click', closeCart);
  $$('[data-close-cart]').forEach(el => el.addEventListener('click', closeCart));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && $('#cartDrawer').classList.contains('open')) closeCart();
  });

  $('#cartList').addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return;
    const i = Number(t.dataset.inc ?? t.dataset.dec ?? t.dataset.remove);
    const line = state.cart[i]; if (!line) return;
    const p = productById(line.productId);
    if ('inc' in t.dataset) line.qty = Math.min(lineCap(p), line.qty + 1);
    if ('dec' in t.dataset) line.qty -= 1;
    if ('remove' in t.dataset || line.qty <= 0) state.cart.splice(i, 1);
    state.pendingOrder = null;
    saveCart();
    renderCart();
  });

  $('#toCheckoutBtn').addEventListener('click', () => {
    if (!state.cart.length) return;
    setDrawerView('checkout');
    $('#viewCheckout input[name="firstName"]').focus();
  });
  $('#backToBagBtn').addEventListener('click', () => setDrawerView('bag'));
  $('#viewCheckout').addEventListener('submit', submitOrder);
}

/* ────────────────────────────────────────────────────────────
   10. APPS SCRIPT CONNECTION
   ──────────────────────────────────────────────────────────── */
async function postToAppsScript(payload, timeoutMs = CONFIG.REQUEST_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(CONFIG.APPS_SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      redirect: 'follow',
      signal: controller.signal
    });
    if (!res.ok) throw new Error('The order service is unavailable right now.');
    let data;
    try { data = await res.json(); }
    catch { throw new Error('The order service sent an unexpected reply. Check the Apps Script deployment access is set to "Anyone".'); }
    if (!data.ok) throw new Error(data.message || 'The request could not be completed.');
    return data;
  } catch (err) {
    if (err.name === 'AbortError') throw new Error('The request timed out — it may still have gone through. Check your email before trying again.');
    if (err instanceof TypeError) throw new Error('Could not reach the order service. Check your connection and try again.');
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/** Sold-out / closed flags from the Products sheet. Prices are ignored on purpose. */
async function syncCatalog() {
  if (!CONFIG.SYNC_CATALOG || !isWebAppUrl(CONFIG.APPS_SCRIPT_URL)) return;
  try {
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 10000);
    const res = await fetch(CONFIG.APPS_SCRIPT_URL + '?action=catalog', { signal: controller.signal });
    const data = await res.json();
    if (!data.ok || !data.products) return;
    let changed = false;
    PRODUCTS.forEach(p => {
      const live = data.products[p.id];
      if (!live) return;
      if (typeof live.stock === 'number' && live.stock !== p.stock) { p.stock = live.stock; changed = true; }
      if (live.active === false && p.active !== false) { p.active = false; changed = true; }
    });
    if (changed) { renderProducts(); renderCart(); }
  } catch (err) {
    console.info('Live stock not loaded; showing everything as open.', err);
  }
}

/* ────────────────────────────────────────────────────────────
   11. SEND ORDER REQUEST
   ──────────────────────────────────────────────────────────── */
function validateForm(form) {
  let firstBad = null;
  $$('input[required], textarea[required]', form).forEach(el => {
    const bad = !el.value.trim() || (el.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(el.value.trim()));
    el.setAttribute('aria-invalid', bad);
    if (bad && !firstBad) firstBad = el;
  });
  if (firstBad) firstBad.focus();
  return !firstBad;
}

function showStatus(el, message, type = 'error') {
  el.className = `form-status ${type}`;
  el.innerHTML = message;
  el.hidden = false;
  el.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
}

function buildOrderPayload(form) {
  const f = new FormData(form);
  const items = state.cart.map(l => {
    const p = productById(l.productId);
    return {
      productId: p.id,
      productName: p.name,
      collection: collectionById(p.collection)?.name || p.collection,
      color: l.color,
      size: l.size,
      option: l.option,
      qty: l.qty
    };
  });
  return {
    type: 'order',
    source: 'jstyles-shop',
    pricing: 'confirm-by-email',
    orderPage: collectionById(PAGE_COLLECTION)?.name || 'jStyles',
    submittedAt: new Date().toISOString(),
    customer: {
      firstName: String(f.get('firstName') || '').trim(),
      lastName: String(f.get('lastName') || '').trim(),
      email: String(f.get('email') || '').trim().toLowerCase(),
      phone: String(f.get('phone') || '').trim(),
      fulfillment: f.get('fulfillment') || 'Pickup',
      notes: String(f.get('notes') || '').trim()
    },
    items,
    totals: { count: cartCount() }
  };
}

function mailtoFallback(payload) {
  const lines = payload.items.map(i => `• ${i.qty} × ${i.productName} (${[i.color, i.size, i.option].filter(Boolean).join(', ')})`);
  const c = payload.customer;
  const body = `Hi jStyles,\n\nI'd like to order (${payload.orderPage}):\n${lines.join('\n')}\n\nName: ${c.firstName} ${c.lastName}\nPhone: ${c.phone}\n${c.fulfillment}\nNotes: ${c.notes}\n\nPlease email me to confirm pricing.`;
  return `mailto:${CONFIG.CONTACT_EMAIL}?subject=${encodeURIComponent('jStyles order request')}&body=${encodeURIComponent(body)}`;
}

async function submitOrder(e) {
  e.preventDefault();
  if (state.submitting) return;
  const form = e.currentTarget;
  const status = $('#checkoutStatus');
  status.hidden = true;

  if (!state.cart.length) { setDrawerView('bag'); return; }
  if (!validateForm(form)) { showStatus(status, 'Please fill in the highlighted fields.'); return; }
  if (form.elements.website?.value) { setDrawerView('success'); return; } // honeypot: quietly ignore bots

  const payload = buildOrderPayload(form);

  if (!isWebAppUrl(CONFIG.APPS_SCRIPT_URL)) {
    showStatus(status, `Online ordering is being set up. <a href="${escapeHTML(mailtoFallback(payload))}">Email this request to jStyles</a> and we'll confirm it.`);
    return;
  }

  // Re-use the same order id if the customer retries the exact same order,
  // so the Apps Script can ignore duplicates.
  const fingerprint = JSON.stringify([payload.customer, payload.items]);
  if (!state.pendingOrder || state.pendingOrder.fingerprint !== fingerprint) {
    state.pendingOrder = { fingerprint, orderId: makeId('JS') };
  }
  payload.orderId = state.pendingOrder.orderId;

  const btn = $('#placeOrderBtn');
  const label = btn.textContent;
  state.submitting = true;
  btn.disabled = true;
  btn.textContent = 'Sending…';

  try {
    const result = await postToAppsScript(payload);
    $('#successOrderId').textContent = result.orderId || payload.orderId;
    $('#successMessage').innerHTML =
      `We got your request and sent a copy to <strong>${escapeHTML(payload.customer.email)}</strong>.<br /><br />` +
      `${escapeHTML(CONFIG.PRICING_NOTE)} We'll email your total and e-transfer details, so please don't send payment yet.`;
    state.cart = [];
    state.pendingOrder = null;
    saveCart();
    renderCart();
    form.reset();
    setDrawerView('success');
  } catch (err) {
    console.error('Order error:', err);
    showStatus(status, `${escapeHTML(err.message)}<br />Your list is saved. Reference: <strong>${escapeHTML(payload.orderId)}</strong>. Need help? <a href="${escapeHTML(mailtoFallback(payload))}">Email us</a>.`);
    toast('Request not sent — see details', true);
  } finally {
    state.submitting = false;
    btn.disabled = false;
    btn.textContent = label;
  }
}

/* ────────────────────────────────────────────────────────────
   12. MY WORK
   ──────────────────────────────────────────────────────────── */
function workCard(w, i) {
  const views = w.images.length > 1 ? `<span class="work-views">${w.images.length} views</span>` : '';
  return `
    <figure class="work-card" style="--d:${Math.min(i, 8) * 45}ms; --tilt:${i % 2 ? 1.2 : -1.2}deg">
      <button class="work-media" type="button" data-work="${w.id}" aria-label="Open ${escapeHTML(w.title)}">
        <img src="${workImg(w.images[0].src)}" alt="${escapeHTML(w.title)}" loading="${i < 4 ? 'eager' : 'lazy'}" decoding="async" width="400" height="460" />
        ${views}
      </button>
      <figcaption>
        <span class="work-tag">${escapeHTML(w.tag)}</span>
        <strong>${escapeHTML(w.title)}</strong>
      </figcaption>
    </figure>`;
}

function filteredWork() {
  return WORK.filter(w => state.workFilter === 'all' || w.type === state.workFilter);
}

function renderWork() {
  const list = filteredWork();
  $('#workGrid').innerHTML = list.map(workCard).join('');
  $('#workCount').textContent = plural(list.length, 'piece');
}

function renderWorkChips() {
  $('#workChips').innerHTML = WORK_TYPES.map(t =>
    `<button class="chip" type="button" data-wtype="${t.id}" aria-pressed="${state.workFilter === t.id}">${escapeHTML(t.label)}</button>`).join('');
}

function openWork(id) {
  const list = filteredWork();
  const index = Math.max(0, list.findIndex(w => w.id === id));
  state.work = { list, index, view: 0 };
  syncWork();
  openDialog($('#workDialog'));
}

function syncWork() {
  const { list, index, view } = state.work;
  const w = list[index];
  const shot = w.images[view] || w.images[0];
  $('#wkImage').src = workImg(shot.src);
  $('#wkImage').alt = `${w.title} — ${shot.label}`;
  $('#wkTag').textContent = w.tag;
  $('#wkTitle').textContent = w.title;
  $('#wkDesc').textContent = w.desc;
  $('#wkCount').textContent = `${index + 1} / ${list.length}`;
  $('#wkViews').innerHTML = w.images.length > 1 ? w.images.map((s, i) =>
    `<button class="chip small" type="button" data-view="${i}" aria-pressed="${i === view}">${escapeHTML(s.label)}</button>`).join('') : '';
  $('#wkCta').href = `contact.html?like=${encodeURIComponent(w.title)}#custom`;
  const many = list.length > 1;
  $('#wkPrev').hidden = !many;
  $('#wkNext').hidden = !many;
}

function stepWork(dir) {
  const s = state.work;
  if (!s || s.list.length < 2) return;
  s.index = (s.index + dir + s.list.length) % s.list.length;
  s.view = 0;
  syncWork();
}

function bindWork() {
  $('#workChips').addEventListener('click', e => {
    const c = e.target.closest('[data-wtype]'); if (!c) return;
    state.workFilter = c.dataset.wtype;
    $$('#workChips .chip').forEach(b => b.setAttribute('aria-pressed', b.dataset.wtype === state.workFilter));
    renderWork();
  });
  $('#workGrid').addEventListener('click', e => {
    const b = e.target.closest('[data-work]'); if (b) openWork(b.dataset.work);
  });
  $('#wkPrev').addEventListener('click', () => stepWork(-1));
  $('#wkNext').addEventListener('click', () => stepWork(1));
  $('#wkViews').addEventListener('click', e => {
    const b = e.target.closest('[data-view]'); if (!b) return;
    state.work.view = Number(b.dataset.view); syncWork();
  });
  const dlg = $('#workDialog');
  dlg.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') stepWork(-1);
    if (e.key === 'ArrowRight') stepWork(1);
  });
  dlg.addEventListener('close', () => state.lastFocus?.focus?.());
}

function renderWorkTeaser() {
  const el = $('#workTeaser');
  if (!el) return;
  el.innerHTML = WORK.slice(0, 4).map((w, i) => `
    <a class="teaser-card" href="work.html" style="--tilt:${[-2, 1.5, -1, 2][i % 4]}deg">
      <img src="${workImg(w.images[0].src)}" alt="${escapeHTML(w.title)}" loading="lazy" width="300" height="340" />
      <span>${escapeHTML(w.tag)}</span>
    </a>`).join('');
}

/* ────────────────────────────────────────────────────────────
   13. CUSTOM REQUEST FORM (contact page)
   ──────────────────────────────────────────────────────────── */
function prefillFromWork(form) {
  const like = new URLSearchParams(location.search).get('like');
  if (!like) return;
  const title = like.replace(/[\u0000-\u001f<>]/g, '').slice(0, 80).trim();
  if (!title) return;
  const details = form.elements.details;
  if (!details.value) details.value = `I'd like something like your "${title}" from My Work.\n\n`;
  const note = $('#likeNote');
  if (note) { note.textContent = `Starting from: ${title}`; note.hidden = false; }
}

/* File uploads on the custom form: images or PDFs, sent to Apps Script as base64
   and attached to the owner email. */
const UPLOAD_TYPES = /^(image\/(png|jpe?g|gif|webp|heic|heif)|application\/pdf)$/i;
const UPLOAD_EXT = /\.(png|jpe?g|gif|webp|heic|heif|pdf)$/i;

function formatBytes(n) {
  return n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
}

function checkUploads(files) {
  const max = CONFIG.MAX_UPLOAD_FILES, maxBytes = CONFIG.MAX_UPLOAD_MB * 1048576;
  if (files.length > max) return `Please attach ${max} files or fewer.`;
  for (const f of files) {
    if (!(UPLOAD_TYPES.test(f.type) || UPLOAD_EXT.test(f.name))) return `${f.name} isn't an image or PDF.`;
    if (f.size > maxBytes) return `${f.name} is over ${CONFIG.MAX_UPLOAD_MB} MB. Please send a smaller copy.`;
    if (f.size === 0) return `${f.name} looks empty.`;
  }
  return '';
}

function readFileBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
    reader.onerror = () => reject(new Error(`Couldn't read ${file.name}.`));
    reader.readAsDataURL(file);
  });
}

function bindCustomForm() {
  const form = $('#customForm');
  if (!form) return;
  const status = $('#customStatus');
  prefillFromWork(form);

  const fileInput = form.elements.files;
  const fileList = $('#customFileList');
  const showFiles = () => {
    if (!fileInput || !fileList) return;
    const files = [...fileInput.files];
    fileList.innerHTML = files.map(f => `<li><span>${escapeHTML(f.name)}</span><span>${formatBytes(f.size)}</span></li>`).join('');
    fileList.hidden = !files.length;
    const problem = checkUploads(files);
    fileInput.setAttribute('aria-invalid', problem ? 'true' : 'false');
    if (problem) showStatus(status, escapeHTML(problem)); else status.hidden = true;
  };
  fileInput?.addEventListener('change', showFiles);

  form.addEventListener('submit', async e => {
    e.preventDefault();
    status.hidden = true;
    if (!validateForm(form)) { showStatus(status, 'Please fill in the highlighted fields.'); return; }
    if (form.elements.website?.value) { showStatus(status, 'Thanks! We got your request.', 'ok'); form.reset(); return; }

    const files = fileInput ? [...fileInput.files] : [];
    const uploadProblem = checkUploads(files);
    if (uploadProblem) { showStatus(status, escapeHTML(uploadProblem)); return; }

    const f = new FormData(form);
    const payload = {
      type: 'custom',
      source: 'jstyles-shop',
      requestId: makeId('CR'),
      submittedAt: new Date().toISOString(),
      name: String(f.get('name') || '').trim(),
      email: String(f.get('email') || '').trim().toLowerCase(),
      phone: String(f.get('phone') || '').trim(),
      group: String(f.get('group') || '').trim(),
      items: f.getAll('items'),
      quantity: f.get('quantity'),
      deadline: f.get('deadline'),
      details: String(f.get('details') || '').trim()
    };

    if (!isWebAppUrl(CONFIG.APPS_SCRIPT_URL)) {
      const fileNote = files.length ? `\n\n(Please attach these files to this email: ${files.map(x => x.name).join(', ')})` : '';
      const body = `Name: ${payload.name}\nGroup: ${payload.group}\nItems: ${payload.items.join(', ')}\nQuantity: ${payload.quantity}\nNeeded by: ${payload.deadline}\n\n${payload.details}${fileNote}`;
      location.href = `mailto:${CONFIG.CONTACT_EMAIL}?subject=${encodeURIComponent('Custom merch request')}&body=${encodeURIComponent(body)}`;
      return;
    }

    const btn = form.querySelector('button[type="submit"]');
    const label = btn.innerHTML;
    btn.disabled = true;
    btn.textContent = files.length ? 'Uploading files…' : 'Sending…';
    try {
      if (files.length) {
        payload.attachments = await Promise.all(files.map(async file => ({
          name: file.name,
          type: file.type || (/\.pdf$/i.test(file.name) ? 'application/pdf' : 'application/octet-stream'),
          data: await readFileBase64(file)
        })));
      }
      await postToAppsScript(payload, files.length ? CONFIG.UPLOAD_TIMEOUT_MS : CONFIG.REQUEST_TIMEOUT_MS);
      form.reset();
      if (fileList) { fileList.innerHTML = ''; fileList.hidden = true; }
      showStatus(status, `<strong>Request sent!</strong> We'll be in touch at ${escapeHTML(payload.email)} soon.`, 'ok');
    } catch (err) {
      showStatus(status, `${escapeHTML(err.message)} You can also email <a href="mailto:${CONFIG.CONTACT_EMAIL}">${CONFIG.CONTACT_EMAIL}</a>.`);
    } finally {
      btn.disabled = false;
      btn.innerHTML = label;
    }
  });
}

/* ────────────────────────────────────────────────────────────
   14. HEADER, MENU, MISC
   ──────────────────────────────────────────────────────────── */
function bindChrome() {
  const header = $('#siteHeader');
  const onScroll = () => header?.classList.toggle('scrolled', window.scrollY > 10);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Mobile menu
  const menuBtn = $('#menuBtn');
  const nav = $('#mainNav');
  const setMenu = open => {
    nav.classList.toggle('open', open);
    document.body.classList.toggle('menu-open', open);
    menuBtn.setAttribute('aria-expanded', open);
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  };
  if (menuBtn && nav) {
    menuBtn.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
    nav.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
    window.addEventListener('resize', () => { if (window.innerWidth >= 1000 && nav.classList.contains('open')) setMenu(false); });
  }

  // "Shop" dropdown (desktop) — on phones the store links are always listed
  const subBtns = $$('.nav-sub-btn');
  const closeSubs = except => subBtns.forEach(b => {
    if (b === except) return;
    b.setAttribute('aria-expanded', 'false');
    b.parentElement.classList.remove('open');
  });
  subBtns.forEach(btn => btn.addEventListener('click', e => {
    e.stopPropagation();
    const open = btn.getAttribute('aria-expanded') !== 'true';
    closeSubs(btn);
    btn.setAttribute('aria-expanded', open);
    btn.parentElement.classList.toggle('open', open);
  }));
  document.addEventListener('click', e => { if (!e.target.closest('.has-sub')) closeSubs(); });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    closeSubs();
    if (nav?.classList.contains('open')) { setMenu(false); menuBtn.focus(); }
  });

  // Close a dialog by tapping its backdrop
  $$('dialog.sheet').forEach(d => d.addEventListener('click', e => { if (e.target === d) closeDialog(d); }));

  $$('[data-contact="email"]').forEach(a => { a.href = `mailto:${CONFIG.CONTACT_EMAIL}`; });
  $$('[data-contact="sms"]').forEach(a => { a.href = `sms:${CONFIG.CONTACT_SMS}`; });
  $$('[data-contact-text="email"]').forEach(el => { el.textContent = CONFIG.CONTACT_EMAIL; });
  $$('[data-contact-text="sms"]').forEach(el => { el.textContent = CONFIG.CONTACT_PHONE_LABEL; });
  $$('[data-pricing-note]').forEach(el => { el.textContent = CONFIG.PRICING_NOTE; });
  $$('.js-year').forEach(el => { el.textContent = new Date().getFullYear(); });

  // Clear the red "invalid" outline as soon as a field is edited
  document.addEventListener('input', e => {
    if (e.target.matches('[aria-invalid="true"]')) e.target.setAttribute('aria-invalid', 'false');
  });
}

/* ────────────────────────────────────────────────────────────
   INIT
   ──────────────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  bindChrome();

  if (PAGE === 'home') {
    renderStoreTiles($('#collectionGrid'));
    renderWorkTeaser();
    return;
  }
  if (PAGE === 'work') {
    renderWorkChips();
    renderWork();
    bindWork();
    return;
  }
  if (PAGE === 'contact') {
    bindCustomForm();
    return;
  }
  // Store page (wos.html, tournament.html, aiden-army.html)
  state.cart = loadCart();
  renderStoreTiles($('#otherCollections'), PAGE_COLLECTION);
  renderChips();
  renderProducts();
  renderCart();
  bindProductSheet();
  bindCart();
  $('#typeChips').addEventListener('click', e => { const c = e.target.closest('[data-type]'); if (c) setFilter(c.dataset.type); });
  $$('[data-reset-filters]').forEach(b => b.addEventListener('click', () => setFilter('all')));
  syncCatalog();
});
