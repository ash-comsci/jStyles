/**
 * ════════════════════════════════════════════════════════════
 *  jStyles — Google Apps Script backend (Code.gs)
 * ════════════════════════════════════════════════════════════
 *  The website no longer shows prices. Customers send an ORDER REQUEST
 *  and you confirm the price by email. This script receives the JSON
 *  that script.js sends and:
 *    • logs every order line to ONE master "Orders" sheet. The ORDER
 *      column names the stream: WOS Fan Gear, Tournament Merch,
 *      Aiden's Army or jStyles
 *    • fills the price columns with YOUR reference prices from the
 *      Products sheet (internal only, never sent to the customer)
 *    • checks stock / active flags against the "Products" sheet
 *    • logs custom-merch requests to "Custom Requests"
 *    • emails the customer an HTML confirmation (items, colours, sizes,
 *      and "pricing will be confirmed by email"), emails you a copy,
 *      and adds a Calendar entry per order
 *    • returns JSON: { ok: true, orderId, count }  or  { ok: false, message }
 *
 *  SETUP (one time)
 *    1. Open the Google Sheet → Extensions → Apps Script → paste this file.
 *    2. Check the CONFIG block below (emails, calendar, sheet id).
 *    3. Run  setup()  once from the editor and approve the permissions.
 *       It creates the three tabs and fills Products with the starter list.
 *    4. Deploy → New deployment → type "Web app"
 *         Execute as: Me      Who has access: Anyone
 *    5. Copy the /exec URL into CONFIG.APPS_SCRIPT_URL in script.js.
 *
 *  UPDATING AN EXISTING DEPLOYMENT (keeps the same URL)
 *    Deploy → Manage deployments → ✏️ Edit → Version: "New version" → Deploy.
 *    (A brand-new deployment gives you a NEW url.)
 *
 *  Still accepts the payloads sent by the older pages (price fields,
 *  orderPage / tournament) so nothing breaks while you switch over.
 * ════════════════════════════════════════════════════════════
 */

/* ─── SETTINGS: fill these in ───────────────────────────────── */
const CONFIG = {
  BRAND: 'jStyles',
  OWNER_EMAIL: 'jstyles.pro@gmail.com',     // gets a copy of every order/request
  PAYMENT_EMAIL: 'jstyles.pro@gmail.com',   // shown to you in the owner email as a reminder
  SPREADSHEET_ID: '',                       // blank when this script is opened from the Sheet (Extensions → Apps Script)
  CALENDAR_ID: '',                          // blank = your default calendar
  TIMEZONE: 'America/Toronto',
  SEND_CUSTOMER_EMAIL: true,
  SEND_OWNER_EMAIL: true,
  ADD_CALENDAR_EVENT: true,
  DEFAULT_STREAM: 'jStyles',                // ORDER column value when a page doesn't say
  PRICING_NOTE: 'Pricing will be confirmed by email.',
  MAX_ITEMS: 60,
  MAX_ATTACHMENTS: 3,                     // files on a custom request
  MAX_ATTACHMENT_MB: 5,                   // per file
  MAX_QTY_PER_LINE: 50
};

const SHEETS = {
  ORDERS: 'Orders',
  CUSTOM: 'Custom Requests',
  PRODUCTS: 'Products'
};

// Same columns as before, so your existing Orders sheet keeps working.
// Unit Price / Line Total / Order Total are YOUR reference prices from the
// Products sheet. They are never shown on the website or to the customer.
const ORDER_HEADERS = [
  'Timestamp', 'Order ID', 'ORDER', 'Status', 'Payment', 'First Name', 'Last Name', 'Email', 'Phone',
  'Fulfillment', 'Product ID', 'Product', 'Colour', 'Size', 'Option', 'Qty', 'Unit Price',
  'Line Total', 'Order Total', 'Notes', 'Source'
];
const CUSTOM_HEADERS = [
  'Timestamp', 'Request ID', 'Status', 'Name', 'Email', 'Phone', 'Team / Group',
  'Items', 'Quantity', 'Needed By', 'Details'
];
const PRODUCT_HEADERS = ['Product ID', 'Name', 'Collection', 'Price', 'Stock', 'Active'];

const STATUS_NEW = 'New – confirm price';

// Starter rows for the Products sheet (used by setup() only; it never
// overwrites rows you already have). Price = your private reference price.
// Stock blank = unlimited. Active FALSE = hidden / closed on the website.
const SEED_PRODUCTS = [
  ['wos-hoodie', 'Elite Sideline Hoodie', 'WOS Fan Gear', 60, '', true],
  ['wos-quarter-zip', 'Sideline Quarter Zip', 'WOS Fan Gear', 55, '', true],
  ['wos-tee', 'Sideline Tee', 'WOS Fan Gear', 30, '', true],
  ['wos-long-sleeve', 'Long Sleeve', 'WOS Fan Gear', 25, '', true],
  ['wos-womens-tank', "Women's Tank Top", 'WOS Fan Gear', 25, '', true],
  ['wos-mens-tank', "Men's Tank Top", 'WOS Fan Gear', 25, '', true],
  ['wos-sweats', 'Sideline Sweats', 'WOS Fan Gear', 30, '', true],
  ['wos-cap', 'Ball Cap', 'WOS Fan Gear', 25, '', true],
  ['wos-snapback', 'Snapback Trucker Cap', 'WOS Fan Gear', '', '', true], // add your price in the Products tab
  ['wos-toque', 'Cuffed Toque', 'WOS Fan Gear', '', '', true], // add your price in the Products tab
  ['wos-pom-toque', 'Striped Pom Toque', 'WOS Fan Gear', '', '', true], // add your price in the Products tab
  ['wos-muskoka', 'Ribbed Muskoka Toque', 'WOS Fan Gear', '', '', true], // add your price in the Products tab
  ['wos-beanie', 'Knit Beanie', 'WOS Fan Gear', '', '', true], // add your price in the Products tab
  ['aa-hoodie', "Aiden's Army Hoodie", "Aiden's Army", 60, '', true],
  ['aa-tee', "Aiden's Army Tee", "Aiden's Army", 25, '', true],
  ['aa-cap', "Aiden's Army Ball Cap", "Aiden's Army", 25, '', true],
  ['aa-fitted', "Aiden's Army Fitted Hat", "Aiden's Army", 30, '', true],
  ['grind-hoodie', 'The Grind Hoodie', 'Tournament Merch', 60, '', true],
  ['613-hoodie', '613 Showdown Hoodie', 'Tournament Merch', 60, '', true],
  ['wc27-hoodie', 'Warrior Classic 2027 Hoodie', 'Tournament Merch', '', '', true], // add your price in the Products tab
  ['wc-hoodie', 'Warrior Classic Hoodie', 'Tournament Merch', 60, '', false],
  ['wc-tee', 'Warrior Classic Tee', 'Tournament Merch', 25, '', false],
  ['ash-hoodie', 'All Saints Harmonics Hoodie', 'All Saints Harmonics', 40, '', true]
];

/* ════════════════════════════════════════════════════════════
   ENTRY POINTS
   ════════════════════════════════════════════════════════════ */

/** GET  ?action=catalog  → stock + open/closed for the website (no prices). */
function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || '';
  if (action === 'catalog') {
    return json_({ ok: true, products: readCatalog_() });
  }
  return json_({ ok: true, service: CONFIG.BRAND + ' orders', time: new Date().toISOString() });
}

/** POST  JSON body (sent as text/plain) → order request or custom request. */
function doPost(e) {
  let payload;
  try {
    payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return json_({ ok: false, message: 'Invalid request format.' });
  }

  try {
    if (payload.type === 'custom') return json_(handleCustomRequest_(payload));
    return json_(handleOrder_(payload));
  } catch (err) {
    console.error(err && err.stack ? err.stack : err);
    return json_({ ok: false, message: err && err.userMessage ? err.userMessage : 'Something went wrong on our side. Please try again or email ' + CONFIG.OWNER_EMAIL + '.' });
  }
}

/* ════════════════════════════════════════════════════════════
   ORDER REQUESTS
   ════════════════════════════════════════════════════════════ */
function handleOrder_(p) {
  const customer = p.customer || {};
  const c = {
    firstName: clean_(customer.firstName, 60),
    lastName: clean_(customer.lastName, 60),
    email: clean_(customer.email, 120).toLowerCase(),
    phone: clean_(customer.phone, 40),
    fulfillment: clean_(customer.fulfillment, 40) || 'Pickup',
    notes: clean_(customer.notes || customer.note, 1000)
  };
  if (!c.firstName || !c.lastName) throw userError_('Please enter your first and last name.');
  if (!isEmail_(c.email)) throw userError_('Please enter a valid email address.');

  const rawItems = Array.isArray(p.items) ? p.items : [];
  if (!rawItems.length) throw userError_('Your request list is empty.');
  if (rawItems.length > CONFIG.MAX_ITEMS) throw userError_('That request has too many lines. Please contact us for bulk orders.');

  const orderId = clean_(p.orderId, 60) || 'JS-' + Utilities.getUuid().slice(0, 8).toUpperCase();
  const defaultStream = streamName_(p.orderPage || p.tournament);

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ordersSheet = getSheet_(SHEETS.ORDERS, ORDER_HEADERS);

    // Duplicate protection: the website re-sends the same orderId on retry.
    if (orderExists_(ordersSheet, orderId)) {
      return { ok: true, orderId: orderId, count: countQty_(rawItems), duplicate: true };
    }

    const catalog = readCatalogRows_();
    const items = rawItems.map(function (it) {
      const qty = Math.floor(Number(it.qty));
      if (!(qty >= 1 && qty <= CONFIG.MAX_QTY_PER_LINE)) throw userError_('Invalid quantity for ' + clean_(it.productName, 80) + '.');
      const id = clean_(it.productId, 60);
      const row = id ? catalog[id] : null;
      let refPrice = null;   // your private reference price, for the sheet and your email only

      if (row) {
        if (row.active === false) throw userError_(row.name + ' is no longer available. Please remove it from your list.');
        if (typeof row.stock === 'number' && row.stock < qty) {
          throw userError_(row.stock > 0 ? 'Only ' + row.stock + ' left of ' + row.name + '. Please lower the quantity.' : row.name + ' just sold out.');
        }
        refPrice = row.price || null;
      }

      return {
        productId: id,
        productName: clean_(it.productName, 120) || (row && row.name) || 'Item',
        stream: clean_(it.collection, 80) ? streamName_(it.collection) : defaultStream,
        color: clean_(it.color, 40),
        size: clean_(it.size, 40),
        option: clean_(it.option, 60),
        qty: qty,
        refPrice: refPrice,
        refLine: refPrice === null ? null : Math.round(refPrice * qty * 100) / 100,
        inCatalog: !!row
      };
    });

    const priced = items.every(function (i) { return i.refLine !== null; });
    const refTotal = items.reduce(function (s, i) { return s + (i.refLine || 0); }, 0);
    const count = items.reduce(function (s, i) { return s + i.qty; }, 0);
    const now = new Date();

    const rows = items.map(function (i) {
      return [
        now, orderId, i.stream, STATUS_NEW, 'Unpaid',
        c.firstName, c.lastName, c.email, c.phone, c.fulfillment,
        i.productId, i.productName, i.color, i.size, i.option, i.qty,
        i.refPrice === null ? '' : i.refPrice,
        i.refLine === null ? '' : i.refLine,
        priced ? refTotal : '',
        c.notes, clean_(p.source, 40) || 'legacy-page'
      ];
    });
    ordersSheet.getRange(ordersSheet.getLastRow() + 1, 1, rows.length, ORDER_HEADERS.length).setValues(rows);

    decrementStock_(items);
    SpreadsheetApp.flush();

    const order = { orderId: orderId, customer: c, items: items, count: count, date: now,
      priced: priced, refTotal: refTotal };
    // Side effects shouldn't fail the order once it is safely logged.
    safely_(function () { if (CONFIG.SEND_CUSTOMER_EMAIL) sendCustomerEmail_(order); }, 'customer email');
    safely_(function () { if (CONFIG.SEND_OWNER_EMAIL) sendOwnerEmail_(order); }, 'owner email');
    safely_(function () { if (CONFIG.ADD_CALENDAR_EVENT) addCalendarEvent_(order); }, 'calendar');

    return { ok: true, orderId: orderId, count: count };
  } finally {
    lock.releaseLock();
  }
}

function orderExists_(sheet, orderId) {
  if (sheet.getLastRow() < 2) return false;
  return !!sheet.getRange(2, 2, sheet.getLastRow() - 1, 1)
    .createTextFinder(orderId).matchEntireCell(true).findNext();
}

function countQty_(items) {
  return items.reduce(function (s, i) { return s + (Math.floor(Number(i.qty)) || 0); }, 0);
}

/** Maps whatever a page sends to the ORDER column name. */
function streamName_(v) {
  const s = clean_(v, 80);
  if (!s) return CONFIG.DEFAULT_STREAM;
  const k = s.toLowerCase();
  if (k.indexOf('wos') === 0 || k.indexOf('west ottawa') >= 0 || k === 'fan-gear') return 'WOS Fan Gear';
  if (k.indexOf('aiden') >= 0) return "Aiden's Army";
  if (k.indexOf('tournament') >= 0) return 'Tournament Merch';
  if (k === 'jstyles shop') return CONFIG.DEFAULT_STREAM;
  return s;
}

/* ════════════════════════════════════════════════════════════
   CUSTOM REQUESTS
   ════════════════════════════════════════════════════════════ */
function handleCustomRequest_(p) {
  const r = {
    requestId: clean_(p.requestId, 60) || 'CR-' + Utilities.getUuid().slice(0, 8).toUpperCase(),
    name: clean_(p.name, 100),
    email: clean_(p.email, 120).toLowerCase(),
    phone: clean_(p.phone, 40),
    group: clean_(p.group, 120),
    items: (Array.isArray(p.items) ? p.items : []).map(function (x) { return clean_(x, 40); }).join(', '),
    quantity: clean_(p.quantity, 10),
    deadline: clean_(p.deadline, 20),
    details: clean_(p.details, 3000)
  };
  if (!r.name) throw userError_('Please enter your name.');
  if (!isEmail_(r.email)) throw userError_('Please enter a valid email address.');
  if (!r.details) throw userError_('Please tell us a little about your idea.');

  const files = readAttachments_(p.attachments);
  const fileNames = files.map(function (b) { return b.getName(); });
  const sheetDetails = fileNames.length ? r.details + '\n\nAttached files (in your email): ' + fileNames.join(', ') : r.details;

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sheet = getSheet_(SHEETS.CUSTOM, CUSTOM_HEADERS);
    if (sheet.getLastRow() >= 2 && sheet.getRange(2, 2, sheet.getLastRow() - 1, 1)
      .createTextFinder(r.requestId).matchEntireCell(true).findNext()) {
      return { ok: true, requestId: r.requestId, duplicate: true };
    }
    sheet.appendRow([new Date(), r.requestId, 'New', r.name, r.email, r.phone, r.group, r.items, r.quantity, r.deadline, sheetDetails]);
  } finally {
    lock.releaseLock();
  }

  // Owner email with the files attached. If Gmail refuses the attachments, send it
  // again without them and say why, so a request is never lost.
  const ownerMail = function (withFiles, problem) {
    const fileLine = !fileNames.length ? 'None'
      : withFiles ? fileNames.join(', ') + ' (attached)'
      : fileNames.join(', ') + ' (NOT attached: ' + problem + ')';
    const msg = {
      to: CONFIG.OWNER_EMAIL,
      replyTo: r.email,
      subject: 'Custom merch request — ' + r.name + (r.group ? ' (' + r.group + ')' : ''),
      htmlBody: emailShell_('New custom request',
        table_([
          ['Reference', r.requestId], ['Name', r.name], ['Email', r.email], ['Phone', r.phone], ['Team / group', r.group],
          ['Items', r.items], ['Quantity', r.quantity], ['Needed by', r.deadline],
          ['Files', fileLine]
        ]) + '<p style="margin:18px 0 6px;font-weight:700;">Details</p><p style="white-space:pre-wrap;margin:0;">' + esc_(r.details) + '</p>')
    };
    if (withFiles && files.length) msg.attachments = files;
    MailApp.sendEmail(msg);
  };
  try {
    ownerMail(true);
  } catch (err) {
    console.error('custom owner email with files failed: ' + err);
    safely_(function () { ownerMail(false, String(err && err.message || err).slice(0, 200)); }, 'custom owner email');
  }

  safely_(function () {
    MailApp.sendEmail({
      to: r.email,
      replyTo: CONFIG.OWNER_EMAIL,
      name: CONFIG.BRAND,
      subject: 'We got your custom merch request',
      htmlBody: emailShell_('Thanks, ' + esc_(r.name.split(' ')[0]) + '!',
        '<p>We received your custom merch request and will reach out within 1–2 days to talk through design, pricing and timing.</p>' +
        (fileNames.length ? '<p>Files we received: ' + esc_(fileNames.join(', ')) + '</p>' : '') +
        '<p style="color:#9a9aa2;">Reference: ' + esc_(r.requestId) + '</p>')
    });
  }, 'custom customer email');

  return { ok: true, requestId: r.requestId };
}

/* Files a customer attaches to a custom request: images or PDFs only,
   checked here again because anyone can post to the web app. */
const ATTACHMENT_TYPES = {
  'image/png': 'png', 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp',
  'image/heic': 'heic', 'image/heif': 'heif', 'application/pdf': 'pdf'
};
function readAttachments_(list) {
  if (!Array.isArray(list) || !list.length) return [];
  if (list.length > CONFIG.MAX_ATTACHMENTS) throw userError_('Please attach ' + CONFIG.MAX_ATTACHMENTS + ' files or fewer.');
  return list.map(function (a, i) {
    a = a || {};
    let type = clean_(a.type, 60).toLowerCase();
    const rawName = clean_(a.name, 120) || 'file-' + (i + 1);
    const ext = (rawName.match(/\.([a-z0-9]+)$/i) || [])[1];
    if (!ATTACHMENT_TYPES[type] && ext) {
      const byExt = Object.keys(ATTACHMENT_TYPES).filter(function (t) { return ATTACHMENT_TYPES[t] === ext.toLowerCase().replace('jpeg', 'jpg'); })[0];
      if (byExt) type = byExt;
    }
    if (!ATTACHMENT_TYPES[type]) throw userError_(rawName + ' isn\'t an image or PDF.');
    let bytes;
    try { bytes = Utilities.base64Decode(String(a.data || '')); }
    catch (e) { throw userError_('We couldn\'t read ' + rawName + '. Please try attaching it again.'); }
    if (!bytes.length) throw userError_(rawName + ' looks empty.');
    if (bytes.length > CONFIG.MAX_ATTACHMENT_MB * 1048576) throw userError_(rawName + ' is over ' + CONFIG.MAX_ATTACHMENT_MB + ' MB.');
    let name = rawName.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/^\.+/, '');
    if (!/\.[a-z0-9]+$/i.test(name)) name += '.' + ATTACHMENT_TYPES[type];
    return Utilities.newBlob(bytes, type, name);
  });
}

/* ════════════════════════════════════════════════════════════
   PRODUCTS / INVENTORY
   ════════════════════════════════════════════════════════════ */
function readCatalogRows_() {
  const sheet = getSpreadsheet_().getSheetByName(SHEETS.PRODUCTS);
  const out = {};
  if (!sheet || sheet.getLastRow() < 2) return out;
  const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, PRODUCT_HEADERS.length).getValues();
  values.forEach(function (v, idx) {
    const id = String(v[0] || '').trim();
    if (!id) return;
    const stockRaw = v[4];
    out[id] = {
      row: idx + 2,
      name: String(v[1] || id),
      price: Number(v[3]) || 0,
      stock: stockRaw === '' || stockRaw === null ? null : Number(stockRaw),
      active: !(v[5] === false || String(v[5]).toUpperCase() === 'FALSE')
    };
  });
  return out;
}

/** Public shape for the website: open/closed and stock only. No prices. */
function readCatalog_() {
  const rows = readCatalogRows_();
  const out = {};
  Object.keys(rows).forEach(function (id) {
    const r = rows[id];
    out[id] = { active: r.active };
    if (typeof r.stock === 'number' && !isNaN(r.stock)) out[id].stock = r.stock;
  });
  return out;
}

function decrementStock_(items) {
  const sheet = getSpreadsheet_().getSheetByName(SHEETS.PRODUCTS);
  if (!sheet) return;
  const catalog = readCatalogRows_();
  const used = {};
  items.forEach(function (i) { if (i.productId) used[i.productId] = (used[i.productId] || 0) + i.qty; });
  Object.keys(used).forEach(function (id) {
    const r = catalog[id];
    if (r && typeof r.stock === 'number' && !isNaN(r.stock)) {
      sheet.getRange(r.row, 5).setValue(Math.max(0, r.stock - used[id]));
    }
  });
}

/* ════════════════════════════════════════════════════════════
   EMAILS + CALENDAR
   ════════════════════════════════════════════════════════════ */

/** Items table. withPrices = true only for YOUR copy. */
function itemsTable_(order, withPrices) {
  const cell = 'padding:10px 0;border-bottom:1px solid #2a2a2e;';
  const rows = order.items.map(function (i) {
    const variant = [i.color, i.size, i.option].filter(String).join(' · ');
    return '<tr>' +
      '<td style="' + cell + '"><strong>' + esc_(i.productName) + '</strong><br><span style="color:#9a9aa2;font-size:13px;">' +
        esc_(variant || '—') + ' · ' + esc_(i.stream) + '</span></td>' +
      '<td style="' + cell + 'text-align:center;">' + i.qty + '</td>' +
      (withPrices ? '<td style="' + cell + 'text-align:right;">' + (i.refLine === null ? '<span style="color:#ff5d6c;">not set</span>' : money_(i.refLine)) + '</td>' : '') +
      '</tr>';
  }).join('');
  const head = '<tr><th align="left" style="color:#9a9aa2;font-size:12px;letter-spacing:1px;">ITEM</th>' +
    '<th style="color:#9a9aa2;font-size:12px;letter-spacing:1px;">QTY</th>' +
    (withPrices ? '<th align="right" style="color:#9a9aa2;font-size:12px;letter-spacing:1px;">REF PRICE</th>' : '') + '</tr>';
  const foot = withPrices
    ? '<tr><td colspan="2" style="padding:14px 0 0;font-weight:700;">Reference total (' + order.count + ' items)</td>' +
      '<td style="padding:14px 0 0;text-align:right;font-size:20px;font-weight:900;color:#fb4f14;">' +
      (order.priced ? money_(order.refTotal) : 'check prices') + '</td></tr>'
    : '<tr><td style="padding:14px 0 0;font-weight:700;">Total items</td><td style="padding:14px 0 0;text-align:center;font-weight:700;">' + order.count + '</td></tr>';
  return '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;font-size:15px;">' +
    head + rows + foot + '</table>';
}

function sendCustomerEmail_(order) {
  const c = order.customer;
  const body =
    '<p>Hi ' + esc_(c.firstName) + ', thanks for your order request! Here\'s what you asked for.</p>' +
    '<p style="font-size:13px;color:#9a9aa2;margin:0 0 16px;">Reference <strong style="color:#4a7fd6;">' + esc_(order.orderId) + '</strong></p>' +
    itemsTable_(order, false) +
    '<div style="margin:24px 0 0;padding:16px;border-radius:8px;background:#1d1d21;border-left:4px solid #4a7fd6;">' +
    '<strong>' + esc_(CONFIG.PRICING_NOTE) + '</strong><br>' +
    'We\'ll reply to this email with your total and how to pay. Please don\'t send payment until you hear from us.</div>' +
    '<p style="margin-top:20px;">Fulfillment: <strong>' + esc_(c.fulfillment) + '</strong>' +
    (c.notes ? '<br>Your notes: ' + esc_(c.notes) : '') + '</p>' +
    '<p>Need to change something? Just reply to this email.</p>';
  MailApp.sendEmail({
    to: c.email,
    replyTo: CONFIG.OWNER_EMAIL,
    name: CONFIG.BRAND,
    subject: 'Your ' + CONFIG.BRAND + ' order request ' + order.orderId,
    htmlBody: emailShell_('Request received', body)
  });
}

function sendOwnerEmail_(order) {
  const c = order.customer;
  const streams = unique_(order.items.map(function (i) { return i.stream; })).join(', ');
  const missing = order.items.some(function (i) { return !i.inCatalog || i.refLine === null; });
  const body =
    '<p style="margin:0 0 14px;padding:10px 12px;background:#1d1d21;border-left:4px solid #fb4f14;">' +
    'The customer has <strong>not</strong> seen a price. Reply to this email (it goes to ' + esc_(c.email) + ') with their total and payment details' +
    (CONFIG.PAYMENT_EMAIL ? ' (e-transfer to ' + esc_(CONFIG.PAYMENT_EMAIL) + ')' : '') + ', then set Status in the Orders sheet.</p>' +
    table_([
      ['Order', order.orderId], ['ORDER stream', streams], ['Name', c.firstName + ' ' + c.lastName],
      ['Email', c.email], ['Phone', c.phone], ['Fulfillment', c.fulfillment], ['Notes', c.notes]
    ]) +
    (missing ? '<p style="color:#ff5d6c;font-weight:700;">⚠ Some items have no price in the Products sheet. Check them before you reply.</p>' : '') +
    '<div style="height:16px"></div>' + itemsTable_(order, true) +
    '<p style="color:#9a9aa2;font-size:12px;margin-top:10px;">Reference prices come from your Products sheet and are for you only.</p>';
  MailApp.sendEmail({
    to: CONFIG.OWNER_EMAIL,
    replyTo: c.email,
    subject: 'New order request ' + order.orderId + ' — ' + c.firstName + ' ' + c.lastName + ' — ' + streams + ' (' + order.count + (order.count === 1 ? ' item)' : ' items)'),
    htmlBody: emailShell_('New order request · ' + esc_(streams), body)
  });
}

function addCalendarEvent_(order) {
  const cal = CONFIG.CALENDAR_ID ? CalendarApp.getCalendarById(CONFIG.CALENDAR_ID) : CalendarApp.getDefaultCalendar();
  if (!cal) return;
  const c = order.customer;
  const streams = unique_(order.items.map(function (i) { return i.stream; })).join(', ');
  const lines = order.items.map(function (i) {
    return i.qty + ' × ' + i.productName + ' (' + [i.color, i.size, i.option].filter(String).join(', ') + ') — ' + i.stream;
  });
  const start = order.date;
  const end = new Date(start.getTime() + 15 * 60 * 1000);
  cal.createEvent(
    '🧢 ' + CONFIG.BRAND + ' order — ' + c.firstName + ' ' + c.lastName + ' (' + streams + ', ' + order.count + (order.count === 1 ? ' item)' : ' items)'),
    start, end,
    { description: 'Order ' + order.orderId + ' · price to confirm by email\n' + c.email + (c.phone ? ' · ' + c.phone : '') + '\n' + c.fulfillment + '\n\n' + lines.join('\n') + (c.notes ? '\n\nNotes: ' + c.notes : '') }
  );
}

function emailShell_(title, inner) {
  return '<div style="background:#0b0d10;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;">' +
    '<div style="max-width:600px;margin:0 auto;background:#14171c;border-radius:10px;overflow:hidden;color:#f6f1e7;">' +
    '<div style="height:6px;background:#fb4f14;"></div><div style="height:3px;background:#f6f1e7;"></div><div style="height:6px;background:#4a7fd6;"></div>' +
    '<div style="padding:22px 28px;">' +
    '<div style="font-size:12px;letter-spacing:3px;font-weight:900;color:#fb4f14;">JSTYLES</div>' +
    '<div style="font-size:28px;font-weight:900;margin-top:4px;text-transform:uppercase;">' + title + '</div></div>' +
    '<div style="padding:0 28px 24px;line-height:1.55;">' + inner + '</div>' +
    '<div style="padding:16px 28px;border-top:1px solid #2a2a2e;color:#9a9aa2;font-size:12px;">' + CONFIG.BRAND + ' · Custom apparel &amp; team gear · Questions? Reply to this email.</div>' +
    '</div></div>';
}

function table_(pairs) {
  return '<table role="presentation" cellspacing="0" cellpadding="0" style="font-size:15px;">' +
    pairs.filter(function (p) { return p[1]; }).map(function (p) {
      return '<tr><td style="padding:4px 16px 4px 0;color:#9a9aa2;vertical-align:top;">' + esc_(p[0]) + '</td><td style="padding:4px 0;">' + esc_(p[1]) + '</td></tr>';
    }).join('') + '</table>';
}

/* ════════════════════════════════════════════════════════════
   SETUP + HELPERS
   ════════════════════════════════════════════════════════════ */

/** Run once from the editor. Safe to run again (won't duplicate products). */
function setup() {
  getSheet_(SHEETS.ORDERS, ORDER_HEADERS);
  getSheet_(SHEETS.CUSTOM, CUSTOM_HEADERS);
  const products = getSheet_(SHEETS.PRODUCTS, PRODUCT_HEADERS);
  const existing = readCatalogRows_();
  const missing = SEED_PRODUCTS.filter(function (r) { return !existing[r[0]]; });
  if (missing.length) products.getRange(products.getLastRow() + 1, 1, missing.length, PRODUCT_HEADERS.length).setValues(missing);
  products.getRange(2, 6, Math.max(1, products.getLastRow() - 1), 1).insertCheckboxes();
  // Touch the services once so all permissions are requested now.
  MailApp.getRemainingDailyQuota();
  if (CONFIG.ADD_CALENDAR_EVENT) CalendarApp.getDefaultCalendar();
  Logger.log('jStyles setup complete. Products added: ' + missing.length);
}

/** Self-test from the editor. Sends REAL emails, but only to OWNER_EMAIL. */
function testOrder() {
  const res = doPost({ postData: { contents: JSON.stringify({
    type: 'order', source: 'editor-test', pricing: 'confirm-by-email', orderId: 'TEST-' + Date.now(),
    orderPage: 'WOS Fan Gear',
    customer: { firstName: 'Test', lastName: 'Order', email: CONFIG.OWNER_EMAIL, fulfillment: 'Pickup', notes: 'Editor test' },
    items: [
      { productId: 'wos-cap', productName: 'Ball Cap', collection: 'WOS Fan Gear', color: 'Black', size: 'One Size', qty: 1 },
      { productId: 'aa-tee', productName: "Aiden's Army Tee", collection: "Aiden's Army", color: 'Black', size: 'YM', qty: 2 }
    ]
  }) } });
  Logger.log(res.getContent());
}

function getSpreadsheet_() {
  const ss = CONFIG.SPREADSHEET_ID ? SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('This script is not attached to a Google Sheet. Paste your order sheet\'s ID ' +
      '(the long code between /d/ and /edit in the sheet\'s address) into CONFIG.SPREADSHEET_ID, ' +
      'or open the sheet and use Extensions → Apps Script instead.');
  }
  return ss;
}

function getSheet_(name, headers) {
  const ss = getSpreadsheet_();
  let sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers])
      .setFontWeight('bold').setBackground('#111418').setFontColor('#fb4f14');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** Trim, cap length, and stop spreadsheet formula injection (=, +, -, @). */
function clean_(v, max) {
  let s = String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max || 200);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function isEmail_(s) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(s)); }
function esc_(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function money_(n) { return '$' + (Number(n) % 1 ? Number(n).toFixed(2) : Number(n)); }
function unique_(arr) { return arr.filter(function (v, i) { return arr.indexOf(v) === i; }); }
function userError_(msg) { const e = new Error(msg); e.userMessage = msg; return e; }
function safely_(fn, label) { try { fn(); } catch (err) { console.error(label + ' failed: ' + err); } }
