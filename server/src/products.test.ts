import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { config } from "./config.js";
import { findProducts, pickListings } from "./lib/products.js";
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
  assert.equal(l[1].url, "https://www.google.com/shopping/product/1");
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
