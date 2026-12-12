import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { config } from "./config.js";
import { chooseStore, findProducts, isStoreUrl, pickListings, resolveBuyLink } from "./lib/products.js";
import { AppError } from "./lib/errors.js";

config.shopping.enabled = true;
config.shopping.apiKey = "test-key";

const raw = [
  { title: "Reading Journal A5", source: "Amazon.in", price: "₹499.00", extracted_price: 499, link: "https://www.amazon.in/dp/x", thumbnail: "https://img.example/a.jpg" },
  { title: "Luxury Journal", source: "Store", price: "₹5,999.00", extracted_price: 5999, link: "https://store.example/j" },
  { title: "Book Log", source: "Flipkart", price: "₹299.00", extracted_price: 299, product_link: "https://www.google.com/shopping/product/1" },
  { title: "No link item", source: "X", price: "₹100", extracted_price: 100 },
  { title: "Insecure", source: "X", price: "₹100", extracted_price: 100, link: "http://insecure.example" },
  { title: "Dollar item", source: "US shop", price: "$12.00", extracted_price: 12, link: "https://us.example/i" },
  { title: "Reading Journal A5", source: "Amazon.in", price: "₹499.00", extracted_price: 499, link: "https://www.amazon.in/dp/x2" },
  { title: "Free thing", source: "Y", price: "₹0", extracted_price: 0, link: "https://y.example" },
];

test("keeps only real, https, in-budget, right-currency, unique listings", () => {
  const l = pickListings(raw, 3000, "INR");
  assert.deepEqual(
    l.map((x) => x.title),
    ["Reading Journal A5", "Book Log"],
  );
  assert.equal(l[0].image, "https://img.example/a.jpg");
  assert.equal(l[0].directUrl, "https://www.amazon.in/dp/x");
  assert.equal(l[1].directUrl, undefined, "Google pages are not store links");
  assert.equal(l[1].fallbackUrl, "https://www.google.com/shopping/product/1");
  assert.ok(l.every((x) => x.price <= 3000));
});

test("USD rejects other dollar currencies", () => {
  const l = pickListings([{ title: "Mug", source: "S", price: "CA$20.00", extracted_price: 20, link: "https://s.example" }], 50, "USD");
  assert.equal(l.length, 0);
});

test("findProducts calls Google Shopping for the right region and caches", async () => {
  const calls: string[] = [];
  const m = mock.method(globalThis, "fetch", async (url: string) => {
    calls.push(url);
    return new Response(JSON.stringify({ shopping_results: raw }), { status: 200 });
  });
  try {
    const a = await findProducts("reading journal", 3000, "INR");
    const b = await findProducts("Reading  Journal", 1000, "INR");
    assert.equal(calls.length, 1, "second search served from cache");
    const u = new URL(calls[0]);
    assert.equal(u.searchParams.get("engine"), "google_shopping");
    assert.equal(u.searchParams.get("gl"), "in");
    assert.equal(u.searchParams.get("q"), "reading journal");
    assert.equal(a.listings.length, 2);
    assert.equal(a.listings[0].buyUrl, "https://www.amazon.in/dp/x", "direct store link used as-is");
    assert.match(a.listings[1].buyUrl, /^\/api\/buy\/[A-Za-z0-9_-]+\?q=/, "Google-only result goes through the buy redirect");
    assert.deepEqual(b.listings.map((x) => x.price), [499, 299]);
    assert.equal(a.totalFound, raw.length);
  } finally {
    m.mock.restore();
  }
});

test("no results is an empty list, bad key is an auth error", async () => {
  let n = 0;
  const m = mock.method(globalThis, "fetch", async () =>
    ++n === 1
      ? new Response(JSON.stringify({ error: "Google hasn't returned any results for this query." }), { status: 200 })
      : new Response(JSON.stringify({ error: "Invalid API key." }), { status: 401 }),
  );
  try {
    const r = await findProducts("zzzz nothing here", 100, "GBP");
    assert.equal(r.listings.length, 0);
    await assert.rejects(findProducts("another query", 100, "GBP"), (e: unknown) => e instanceof AppError && e.code === "AI_AUTH_ERROR");
  } finally {
    m.mock.restore();
  }
});

test("isStoreUrl rejects Google pages and non-https", () => {
  assert.ok(isStoreUrl("https://www.flipkart.com/p/1"));
  assert.ok(!isStoreUrl("https://www.google.com/search?ibp=oshop"));
  assert.ok(!isStoreUrl("https://www.google.co.in/shopping/product/1"));
  assert.ok(!isStoreUrl("http://shop.example/p"));
});

test("chooseStore prefers the named store in budget, then the cheapest in budget", () => {
  const stores = [
    { name: "Fancy", link: "https://fancy.example/1", extracted_price: 9000 },
    { name: "Flipkart", link: "https://www.flipkart.com/p/1", extracted_price: 704 },
    { name: "Amazon.in", link: "https://www.amazon.in/dp/1", extracted_price: 834 },
    { name: "Google", link: "https://www.google.com/x" },
  ];
  assert.equal(chooseStore(stores, "Amazon.in", 3000), "https://www.amazon.in/dp/1");
  assert.equal(chooseStore(stores, "Bookscape", 3000), "https://www.flipkart.com/p/1");
  assert.equal(chooseStore(stores, "Amazon.in", 800), "https://www.flipkart.com/p/1", "named store over budget → cheapest in budget");
  assert.equal(chooseStore([{ name: "Google", link: "https://www.google.com/x" }], "x", 10), null);
});

test("buy link resolves to the store page via the product's offers", async () => {
  const calls: string[] = [];
  const m = mock.method(globalThis, "fetch", async (url: string) => {
    calls.push(url);
    const engine = new URL(url).searchParams.get("engine");
    if (engine === "google_shopping")
      return new Response(JSON.stringify({ shopping_results: [{ title: "Book Light", source: "Flipkart", price: "₹600", extracted_price: 600, product_link: "https://www.google.com/search?ibp=oshop&prds=1", immersive_product_page_token: "tok123" }] }), { status: 200 });
    return new Response(JSON.stringify({ product_results: { stores: [{ name: "Flipkart", link: "https://www.flipkart.com/book-light/p/1", extracted_price: 600 }] } }), { status: 200 });
  });
  try {
    const r = await findProducts("clip on book light", 1000, "INR");
    const id = r.listings[0].buyUrl.match(/\/api\/buy\/([^?]+)/)![1];
    assert.equal(await resolveBuyLink(id), "https://www.flipkart.com/book-light/p/1");
    assert.equal(await resolveBuyLink(id), "https://www.flipkart.com/book-light/p/1");
    assert.equal(calls.filter((u) => u.includes("google_immersive_product")).length, 1, "store lookup cached");
    assert.equal(new URL(calls[1]).searchParams.get("page_token"), "tok123");
    assert.equal(await resolveBuyLink("unknownid123"), null);
  } finally {
    m.mock.restore();
  }
});

test("store lookup failure falls back to Google's product page", async () => {
  const m = mock.method(globalThis, "fetch", async (url: string) =>
    new URL(url).searchParams.get("engine") === "google_shopping"
      ? new Response(JSON.stringify({ shopping_results: [{ title: "Mug", source: "X", price: "£9", extracted_price: 9, product_link: "https://www.google.com/search?ibp=oshop&prds=9", immersive_product_page_token: "tokfail" }] }), { status: 200 })
      : new Response("{}", { status: 500 }),
  );
  try {
    const r = await findProducts("coffee mug", 20, "GBP");
    const id = r.listings[0].buyUrl.match(/\/api\/buy\/([^?]+)/)![1];
    assert.equal(await resolveBuyLink(id), "https://www.google.com/search?ibp=oshop&prds=9");
  } finally {
    m.mock.restore();
  }
});
