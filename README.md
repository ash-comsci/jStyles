# jStyles website redesign

Street-style redesign of jstyles.pro. Prices are gone from the website: customers send an
**order request**, and you confirm the price by email.

## Store visibility (December 22, 2026)
WOS Fan Gear and Tournament Merch are hidden from navigation, footers and store tiles.
Aiden's Army and Custom Merch remain listed. The original store pages and ordering code
are retained for existing direct links and QR codes. To list the stores again, restore their
navigation/footer links and set `listed` to true in `COLLECTIONS` in `js/script.js`.

## What changed
- **New look, one style across the site.** Bold condensed type, caution-tape strip, stickers,
  stencil numbers, retro stripes and a light grain. Built phone-first.
- **Colours per area.**
  - jStyles pages (Home, My Work, Contact): Broncos retro orange and light royal blue.
  - WOS Fan Gear (`wos.html`): red, black and white, with product photos on a brushed silver
    backdrop with a red edge so the black gear stands out.
  - Aiden's Army (`aiden-army.html`): green.
  - Tournament Merch (`tournament.html`): Broncos orange and navy blue, with the Warrior Classic 2027 crest.
- **Easier navigation.** One menu on every page: Home, Shop (the three stores), My Work, Custom, Contact.
  On phones it opens full screen; on a computer, Shop is a dropdown.
- **No pricing anywhere on the site.** Product cards, the product view, the cart and the
  form show no prices, and every store says "Pricing will be confirmed by email."
- **One-page ordering.** Each product card has its own colour swatches and size picker and an
  **Add to cart** button, so customers add items without leaving the page. The "Cart (n)" bar
  stays at the bottom of the screen and opens the cart, where they send the order. Tapping the
  photo or "Details" still opens the full view and size chart.
- **New My Work page (`work.html`).** Your 4 sample pieces (All Saints Harmonics Hoodie,
  Aqua Tots Quarter Zip front and back, Supervisor Staff Tee, Orange Performance Tee) with
  filters and a full-screen viewer. "Want something like this?" opens the custom form with the
  piece already named. The home page shows them as a strip too.
- **New WOS items.** Snapback Trucker Cap and Cuffed Toque (both with the red leather patch),
  listed under Hats. Running `setup()` adds their rows to the Products tab with the price left
  blank, so **fill in their prices there** before your order emails can show them.
- **More WOS toques.** Striped Pom Toque (Black & White, Red & Black or Grey & White), Ribbed Muskoka
  Toque and Knit Beanie, all under the Hats & Toques filter. The Cuffed Toque now uses your newer
  photo. Running `setup()` adds their rows to the Products tab with the price left blank.
- **New tournament item.** Warrior Classic 2027 Hoodie in black and white, listed with the other
  Warrior Classic items on the Tournament page. Its price is also left blank in the Products tab.
- **Contact page fixed.** `contact.hmtl` is now `contact.html`, with working links and the custom
  merch form.
- **File uploads on the custom form.** Customers can attach up to 3 images or PDFs (5 MB each),
  like a logo or a sketch. They come to jstyles.pro@gmail.com as attachments on the
  "Custom merch request" email, and their names are noted in the Custom Requests tab. This needs
  the new `Code.gs` deployed; until then the old script won't receive the files.
- **Code.gs updated** (see below). Orders still go through the website to your Apps Script.
- **Tidier folders.** Styles, scripts, images and the Apps Script each have their own folder (below).
  The duplicate copies of every image that sat at the top level are gone (the same files live
  under `images/`), and so is the empty `test` placeholder file.
- **Not touched:** the `nflpicks/` folder is unchanged and nothing on the site links to it.

## Folder layout
```
index.html, work.html, contact.html      jStyles pages (addresses unchanged)
wos.html, tournament.html, aiden-army.html  store pages (addresses unchanged)
CNAME                                    keeps jstyles.pro pointed at the site
css/styles.css                           all the styling
js/script.js                             products, My Work pieces, cart, forms
apps-script/Code.gs                      paste into Google Apps Script (not used by the site directly)
images/brand/                            jStyles logo and favicon
images/logos/                            store crests (WOS, Aiden's Army, 613)
images/products/wos/                     WOS Fan Gear product photos
images/products/aiden-army/              Aiden's Army product photos
images/products/tournament/              Tournament Merch product photos
images/size-charts/                      size charts
images/work/                             My Work photos
images/extras/                           photos the site doesn't use right now (kept, not deleted)
nflpicks/                                family picks site, unchanged and not linked
```
The pages stay at the top level so every existing link and QR code (jstyles.pro/wos.html and so on)
keeps working.

## How orders work now
1. A customer picks items, colours, sizes and quantities and taps **Send order request**.
2. Code.gs logs each line to the **Orders** tab. The **ORDER** column says which store
   (`WOS Fan Gear`, `Tournament Merch`, `Aiden's Army` or `jStyles`). Status is
   "New – confirm price" and Payment is "Unpaid".
3. The customer gets an HTML email listing their items, colours and sizes, saying
   pricing will be confirmed by email and not to pay yet.
4. You get an email with the same list **plus your reference prices** from the Products tab
   (for you only). Reply to it: the reply goes straight to the customer.
5. A Calendar entry is added for each order (no prices in it).

The Price column in the **Products** tab is now private. The website no longer reads it.
Stock and the Active checkbox still work as before.

## Deploy steps (do Code.gs FIRST)
Update Code.gs before you upload the new site. If the new site goes live on the old Code.gs,
customers would get the old email, which shows a total and asks for an e-transfer.

1. Open your jStyles Google Sheet → **Extensions → Apps Script**.
2. Select everything in `Code.gs`, delete it, and paste in the new `apps-script/Code.gs` from this zip.
3. Check the **CONFIG** block at the top: `OWNER_EMAIL`, `PAYMENT_EMAIL`, `CALENDAR_ID`
   (blank = your main calendar) and `SPREADSHEET_ID` (blank when the script is opened from the Sheet).
4. Click **Save**. Select `setup` → **Run** (safe to run again; it won't duplicate anything).
5. **Deploy → Manage deployments → ✏️ Edit → Version: New version → Deploy.**
   This keeps the same `/exec` URL, which `js/script.js` already uses.
   (Only if you make a brand-new deployment: copy the new `/exec` URL and paste it into
   `APPS_SCRIPT_URL` near the top of `js/script.js`.)
6. Optional: run `testOrder` in the editor. It sends a test order email to `OWNER_EMAIL` only
   and adds a TEST row to the Orders tab (delete it after).
7. Make the GitHub repo match this zip. The simplest way: delete everything in the repo
   **except `CNAME` and `nflpicks/`**, then upload the rest of the zip's contents, keeping the folders.
   That removes the old `contact.hmtl`, `styles.css`, `script.js`, `Code.gs`, `test`, the loose
   images at the top level and `images/web/`, which the new site no longer uses.

## Day-to-day
- **Close a drop or mark sold out:** Products tab, Active checkbox or Stock. No redeploy needed.
- **Add a product:** put its photo in that store's `images/products/` folder, add it to `PRODUCTS`
  in `js/script.js` (image like `products/wos/new_item.webp`, `collection:` `fan-gear`,
  `tournament` or `aiden-army`), and add a row in the Products tab with the same ID.
- **Add a My Work piece:** put a .webp in `images/work/` and add an entry to `WORK` in `js/script.js`.
- **After any Code.gs change:** Deploy → Manage deployments → ✏️ → New version.

## One thing to check
The old contact page showed **info@jstyles.pro**, but the scripts and emails use
**jstyles.pro@gmail.com**. The new site shows jstyles.pro@gmail.com everywhere. To use the other
address, change `CONTACT_EMAIL` near the top of `js/script.js` and `OWNER_EMAIL` in `apps-script/Code.gs`.
