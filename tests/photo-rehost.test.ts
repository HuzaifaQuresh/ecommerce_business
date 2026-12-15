import { test } from "node:test";
import assert from "node:assert/strict";
import {
  extForImageType,
  externalPhotosOf,
  fetchPublicPhoto,
  isExternalPhoto,
  isSafePublicUrl,
  rehostPath,
} from "../src/lib/photo-rehost";

test("only photos on other websites count as external", () => {
  assert.equal(isExternalPhoto("https://static-01.daraz.pk/p/a.jpg"), true);
  assert.equal(isExternalPhoto("https://abc.supabase.co/storage/v1/object/public/x.jpg"), false);
  assert.equal(isExternalPhoto("https://smartzone.pk/product-images/a.webp"), false);
  assert.equal(isExternalPhoto("/product-images/a.webp"), false);
  assert.equal(isExternalPhoto(null), false);
});

test("internal and non-web addresses are refused", () => {
  assert.equal(isSafePublicUrl("https://digilog.pk/a.png"), true);
  for (const bad of [
    "http://localhost/a.png",
    "http://127.0.0.1/a.png",
    "http://169.254.169.254/latest",
    "http://[::1]/a.png",
    "file:///etc/passwd",
    "http://intranet/a.png",
    "http://db.internal/a.png",
  ]) {
    assert.equal(isSafePublicUrl(bad), false, bad);
  }
});

test("photo types and stable storage paths", async () => {
  assert.equal(extForImageType("image/jpeg; charset=binary"), "jpg");
  assert.equal(extForImageType("text/html"), null);
  const a = await rehostPath("Smart Plug!", "https://x.pk/1.jpg", "jpg");
  const b = await rehostPath("Smart Plug!", "https://x.pk/1.jpg", "jpg");
  assert.equal(a, b);
  assert.match(a, /^products\/rehosted\/smart-plug-[0-9a-f]{12}\.jpg$/);
});

test("external photos are listed once, main photo first", () => {
  assert.deepEqual(
    externalPhotosOf({
      image_url: "https://a.pk/1.jpg",
      gallery_urls: ["https://a.pk/1.jpg", "/local.webp", "https://b.pk/2.png"],
    }),
    ["https://a.pk/1.jpg", "https://b.pk/2.png"],
  );
});

test("a redirect to an internal address is blocked", async () => {
  const real = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response(null, {
      status: 302,
      headers: { location: "http://169.254.169.254/x" },
    })) as typeof fetch;
  try {
    await assert.rejects(fetchPublicPhoto("https://shop.pk/a.jpg"), /not a public web address/);
  } finally {
    globalThis.fetch = real;
  }
});
