import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const books = JSON.parse(readFileSync(new URL("../data/books.json", import.meta.url), "utf8"));
const categories = JSON.parse(readFileSync(new URL("../data/categories.json", import.meta.url), "utf8"));
test("mobile navigation exposes customer account access and opens the existing account dialog", () => {
  const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(page, /class="mobile-account-link"[^>]*>Log masuk \/ Daftar akaun<\/button>/);
  assert.match(app, /\$\(\x27\.mobile-account-link\x27\)\.addEventListener\(\x27click\x27/);
  assert.match(app, /\$\(\x27#account-dialog\x27\)\.showModal\(\);renderCustomerAccount\(\)/);
  assert.match(css, /\.desktop-nav \.mobile-account-link\{display:flex/);
  assert.match(page, /app\.js\?v=20261212-editorial-format-v2/);
  assert.match(page, /styles\.css\?v=20261219-homepage-hero-refinement-v1/);
  assert.match(css, /\.hero-real-book img\{[^}]*object-fit:cover;[^}]*background:transparent/);
  assert.match(css, /\.hero-real-book\{[^}]*background:transparent/);
});
test("main ILMU 365 URL exposes crawler-readable social preview metadata", () => {
  const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(page, /<link rel="canonical" href="https:\/\/ilmu365\.hellogomogie\.com\/">/);
  assert.match(page, /<meta property="og:type" content="website">/);
  assert.match(page, /<meta property="og:site_name" content="ILMU 365">/);
  assert.match(page, /<meta property="og:url" content="https:\/\/ilmu365\.hellogomogie\.com\/">/);
  assert.match(page, /<meta property="og:title" content="ILMU 365 — Ilmu Baharu Setiap Hari">/);
  assert.match(page, /<meta property="og:description" content="[^"]+">/);
  assert.ok(page.includes('<meta property="og:image" content="https://ilmu365.hellogomogie.com/assets/brand/ilmu365-facebook-preview-from-real-homepage%20%281%29.jpg?v=20261219-homepage-preview">'));
  assert.ok(page.includes('<meta property="og:image:type" content="image/png">'));
  assert.match(page, /<meta property="og:image:width" content="600">/);
  assert.match(page, /<meta property="og:image:height" content="315">/);
  assert.match(page, /<meta name="twitter:card" content="summary_large_image">/);
  assert.ok(page.includes('<meta name="twitter:image" content="https://ilmu365.hellogomogie.com/assets/brand/social-preview.png?v=20261219-fb-preview">'));
});

test("catalogue contains the agreed 30 unique subject categories", () => {
  assert.equal(categories.length, 30);
  assert.equal(new Set(categories).size, categories.length);
});
test("demonstration books have unique IDs and valid category references", () => {
  assert.ok(books.length > 0);
  assert.equal(new Set(books.map(book => book.id)).size, books.length);
  for (const book of books) {
    assert.ok(book.title && book.author && book.description, "book metadata is complete");
    assert.ok(categories.includes(book.category), book.title + " references an unknown category");
    if (book.availability === "editorial_review" && book.id !== "ILM009") assert.equal(book.price, null, book.title + " must not advertise an unapproved price");
    else assert.ok(Number.isFinite(book.price) && book.price >= 0, book.title + " has an invalid price");
    assert.ok(Number.isInteger(book.cover) && book.cover >= 1 && book.cover <= 8, book.title + " has an invalid cover variant");
  }
});
test("sample catalogue does not contain duplicate title-author pairs", () => {
  const pairs = books.map(book => (book.title + "|" + book.author).toLocaleLowerCase("ms"));
  assert.equal(new Set(pairs).size, pairs.length);
});
test("NGO ATAU POLIS is listed as an editorial-review title, not a purchasable item", () => {
  const book = books.find(item => item.id === "ILM009");
  assert.ok(book);
  assert.equal(book.author, "Sukhairi bin Napiah");
  assert.equal(book.publisher, "ILMU 365");
  assert.equal(book.category, "Undang-undang dan Hak Rakyat");
  assert.equal(book.page_count, 35);
  assert.equal(book.availability, "editorial_review");
  assert.equal(book.price, 9.90);
});
test("first real title uses manuscript metadata and a real cover asset", () => {
  const book = books.find(item => item.id === "ILM009");
  assert.ok(book);
  assert.equal(book.title, "NGO ATAU POLIS? Siapa Memberikan Mereka Kuasa?");
  assert.equal(book.subtitle, "Sorotan, Isu, Had Kuasa dan Kesan Terhadap Masyarakat, Undang-Undang dan Institusi Negara");
  assert.equal(book.series, "Siri Bongkar Realiti Malaysia");
  assert.equal(book.author, "Sukhairi bin Napiah");
  assert.equal(book.founder, "Khairi Napiah");
  assert.equal(book.cover_image, "assets/covers/ngo-atau-polis-cover.svg");
  assert.equal(book.availability, "editorial_review");
  assert.equal(book.price, 9.90);
});
test("real cover asset is an embeddable SVG with the compressed artwork", () => {
  const cover = readFileSync(new URL("../assets/covers/ngo-atau-polis-cover.svg", import.meta.url), "utf8");
  assert.match(cover, /^<svg\s/);
  assert.match(cover, /data:image\/webp;base64,/);
});
test("mobile book dialog keeps the real cover inside its grid column", () => {
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.ok(css.includes("@media(max-width:760px)"));
  assert.ok(css.includes(".dialog-book{grid-template-columns:88px minmax(0,1fr);gap:13px;align-items:start}"));
  assert.ok(css.includes(".dialog-cover .cover.cover-image-only{width:84px;height:126px;padding:0}"));
  assert.ok(css.includes(".book-dialog .dialog-details{min-width:0;overflow-wrap:anywhere"));
});
test("mobile real cover has explicit constrained dimensions and stylesheet cache version", () => {
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(css.includes(".dialog-cover .cover.cover-image-only{width:84px;height:126px;padding:0}"));
  assert.ok(!/(?:cover-image-only|cover-image)[^}]*!important/.test(css));
  assert.ok(css.includes(".cover.cover-image-only{width:151px;height:226px;padding:0;background:transparent;}"));
  assert.ok(css.includes("object-fit:cover"));
  assert.ok(html.includes('href="styles.css?v=20261219-homepage-hero-refinement-v1"'));
});
test("ILM009 shows confirmed RM9.90 while remaining unavailable for purchase in editorial review", () => {
  const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
  const books = JSON.parse(readFileSync(new URL("../data/books.json", import.meta.url), "utf8"));
  const book = books.find((item) => item.id === "ILM009");
  assert.equal(book.price, 9.90);
  assert.equal(book.availability, "editorial_review");
  assert.ok(app.includes("const priceLabel=Number(book.price)===0&&!review?'PERCUMA':money(book.price)"));
  assert.ok(app.includes("purchasable?'<button"));
  assert.ok(app.includes("book.availability==='editorial_review'?'<p class="));
});
test("free published books can be available when explicitly priced at RM0 and the private PDF and rights checks pass", () => {
  const worker = readFileSync(new URL("../src/worker.js", import.meta.url), "utf8");
  assert.ok(worker.includes("b.price_set = 1 AND b.price_minor >= 0 AND b.private_ebook_key IS NOT NULL"));
  assert.ok(worker.includes("b.private_ebook_key != ''"));
  assert.ok(worker.includes("b.rights_confirmed = 1"));
});

test("production API catalogue never exposes static demonstration books for purchase", () => {
  const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
  assert.ok(app.includes("cover_image:book.cover_thumbnail_url||book.cover_url||null"));
  assert.ok(app.includes("cover_original_image:book.cover_url||null"));
  assert.ok(app.includes("cover(book,true)"));
  assert.ok(app.includes("book.cover_thumbnail_image||book.cover_image"));
  assert.ok(app.includes("books:liveBooks,"));
  assert.ok(!app.includes("books:[...liveBooks,...demoBooks.filter"));
  assert.ok(!app.includes("const demoResponse=await fetch"));
});
test("production seed stages ILM009 at RM9.90 without bypassing editorial approval", () => {
  const migration = readFileSync(new URL("../migrations/0005_seed_ilm009_editorial_review.sql", import.meta.url), "utf8");
  assert.match(migration, /990, 1, 0, 'MYR'/);
  assert.match(migration, /'review', 1, 0,/);
  assert.match(migration, /editorial_approved/);
  assert.match(migration, /Sukhairi bin Napiah/);
});
test("hero event binding uses querySelectorAll for every rendered cover", () => {
  const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
  const start = app.indexOf("function renderHeroBooks()");
  const end = app.indexOf("\nfunction cover(book)", start);
  const renderer = app.slice(start, end);
  assert.ok(renderer.includes("$('[data-hero-book]')"));
  assert.ok(renderer.includes("$('.hero-real-book img',stack)"));
});
test("live catalogue does not depend on an unused demo catalogue fetch", () => {
  const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
  const start = app.indexOf("async function loadCatalogue()");
  const end = app.indexOf("async function init()", start);
  const loader = app.slice(start, end);
  const liveBranch = loader.slice(loader.indexOf("if(apiBase){"), loader.indexOf("\n  const [booksResponse"));
  assert.ok(!liveBranch.includes("data/books.json"));
  assert.ok(liveBranch.includes("return {"));
});
test("storefront cache keys invalidate the stale pre-fix JavaScript and CSS assets", () => {
  const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(page.includes("styles.css?v=20261219-homepage-hero-refinement-v1"));
  assert.ok(page.includes("app.js?v=20261212-editorial-format-v2"));
  assert.ok(!page.includes("20261210-hero-cover-sizing"));
  assert.ok(!page.includes("20261210-latest-three-covers"));
});

test("cart enforces one copy per e-book title", () => {
  const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
  assert.match(app, /if\(existing\)\{showToast/);
  assert.match(app, /state\.cart\.push\(\{id,qty:1\}\)/);
  assert.match(app, /state\.cart\.length/);
  assert.match(app, /1 salinan/);
  assert.match(app, /money\(Number\(book\.price\)\)/);
  assert.match(app, /Setiap judul e-buku hanya satu salinan/);
});

test("cart rows render the real book thumbnail when available and keep a fallback", () => {
  const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  const start = app.indexOf("function renderCart()");
  const end = app.indexOf("\nfunction openCart()", start);
  const renderer = app.slice(start, end);
  assert.match(renderer, /book\.cover_thumbnail_image\|\|book\.cover_image/);
  assert.match(renderer, /class="cart-mini-cover"/);
  assert.match(renderer, /aria-hidden="true">365/);
  assert.match(css, /\.cart-mini-cover\{[^}]*object-fit:cover/);
});

test("storefront typography raises undersized body and interface text at the source", () => {
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.ok(css.includes("font:15px/1.65 var(--sans)"));
  assert.ok(!/font-size:\s*[1-7]px/.test(css));
  assert.ok(!/font:\s*[^;{}]*?\s\b[1-7]px(?=\/|\s|;)/.test(css));
});

test("catalogue list renders before optional hero, categories and cart components", () => {
  const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
  const start = app.indexOf("async function init()");
  const end = app.indexOf("\ninit();", start);
  const init = app.slice(start, end);
  const listIndex = init.indexOf("try{renderBooks();}");
  const heroIndex = init.indexOf("try{renderHeroBooks();}");
  const categoriesIndex = init.indexOf("try{renderCategories();}");
  const cartIndex = init.indexOf("try{renderCart();}");
  assert.ok(listIndex >= 0 && heroIndex > listIndex);
  assert.ok(categoriesIndex > heroIndex && cartIndex > categoriesIndex);
  assert.ok(init.includes("Katalog gagal dimuatkan"));
  assert.ok(!init.includes("$('#book-grid').hidden=true", init.indexOf("try{renderBooks();}")));
});

test("homepage hero CSS has one consolidated responsive size rule per breakpoint", () => {
  const styles = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.equal((styles.match(/\.hero-art\{height:305px;margin-top:7px\}/g)||[]).length, 1);
  assert.equal((styles.match(/\.hero-art\{height:250px\}/g)||[]).length, 1);
  assert.ok(styles.includes(".hero-real-book img{display:block;width:100%;height:100%"));
  assert.ok(styles.includes("object-fit:contain"));
});

test("homepage hero renders the three latest published books from real catalogue covers", () => {
  const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
  const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(app.includes("function renderHeroBooks()"));
  assert.ok(app.includes(".filter(book=>book.published_at)"));
  assert.ok(app.includes(".slice(0,3)"));
  assert.ok(app.includes("const positions=['hero-book-front','hero-book-mid','hero-book-back']"), 'the newest published book must occupy the front layer');
  assert.ok(app.includes("book.cover_image"));
  assert.ok(app.includes("data-hero-book"));
  assert.ok(app.includes("try{renderBooks();}catch(error)"));
  assert.ok(app.includes("try{renderHeroBooks();}catch(error)"));
  assert.ok(page.includes('id="hero-book-stack"'));
  assert.ok(!page.includes("Fikir.<br>Faham.<br>Bertindak."));
  const styles = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.ok(styles.includes(".hero-real-book img"));
  assert.ok(styles.includes(".hero-book-back"));
});
test("book detail supports sharing and copying its canonical shortlink", () => {
  const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
  assert.ok(app.includes("function bookShareUrl(book)"));
  assert.ok(app.includes("navigator.share"));
  assert.ok(app.includes("data-share-book"));
  assert.ok(app.includes("data-copy-book"));
  assert.ok(app.includes("params.get('book')"));
  const worker = readFileSync(new URL("../src/worker.js", import.meta.url), "utf8");
  assert.ok(worker.includes('share_url: url.origin + "/b/"'));
  const config = JSON.parse(readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8"));
  assert.ok(config.routes.some(route => route.pattern === "ilmu365.hellogomogie.com/b/*"));
});
test("payment return page inline JavaScript parses and uses server-side verification", () => {
  const page = readFileSync(new URL("../payment-return.html", import.meta.url), "utf8");
  const start = page.indexOf("<script>", page.indexOf('<script src="config.js"></script>'));
  const end = page.indexOf("</script>", start);
  assert.ok(start >= 0 && end > start);
  assert.doesNotThrow(() => new vm.Script(page.slice(start + 8, end)));
  assert.match(page, /api\/payments\/verify/);
});
test("free checkout bypasses ToyyibPay and refreshes the customer library after entitlement creation", () => {
  const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
  assert.match(app, /if\(data\.free\)/);
  assert.match(app, /if\(data\.partial\)/);
  assert.match(app, /await renderCustomerAccount\(\)/);
  assert.match(app, /Dapatkan buku percuma/);
});

test("storefront only enables cart and checkout for API-confirmed available books", () => {
  const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
  assert.match(app, /const purchasable=book\.availability==='available'/);
  assert.match(app, /book\.availability!=='available'/);
  assert.match(app, /book\.availability==='available'\)/);
  assert.match(app, /book\.availability==='available'\?'<button/);
});
test("checkout form has explicit responsive grid layout and stacked mobile fields", () => {
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(css, /#checkout-dialog \.checkout-form\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(css, /@media\(max-width:600px\)\{#checkout-dialog\{padding:/);
  assert.match(css, /#checkout-dialog \.checkout-form label\{display:flex;flex-direction:column/);
});
test("Facebook social preview image is a valid 600x315 PNG generated from the committed source asset", () => {
  const source = readFileSync(new URL("../assets/brand/social-preview.png.b64", import.meta.url), "utf8").trim();
  const image = Buffer.from(source, "base64");
  assert.equal(image.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  assert.equal(image.readUInt32BE(16), 600);
  assert.equal(image.readUInt32BE(20), 315);
});
